import { describe, expect, it } from "vitest";
import {
  assetFormSchema,
  assetQrUrl,
  buildTree,
  clampPercent,
  compareAssets,
  descendantIds,
  isCriticality,
} from "./assets";

const base = { number: "ABF-L1", name: "Linie 1", category: "asset", status: "in_operation", criticality: "3" };

describe("assetFormSchema", () => {
  it("turns empty optional form fields into null", () => {
    const v = assetFormSchema.parse({ ...base, manufacturer: "", parent_id: "", year_built: "" });
    expect(v).toMatchObject({ number: "ABF-L1", criticality: 3, manufacturer: null, parent_id: null, year_built: null });
  });
  it("rejects numbers with spaces and invalid years", () => {
    expect(assetFormSchema.safeParse({ ...base, number: "ABF L1" }).success).toBe(false);
    expect(assetFormSchema.safeParse({ ...base, year_built: "1800" }).success).toBe(false);
    expect(assetFormSchema.parse({ ...base, year_built: "2019" }).year_built).toBe(2019);
  });
  it("rejects unknown status and criticality", () => {
    expect(assetFormSchema.safeParse({ ...base, status: "broken" }).success).toBe(false);
    expect(assetFormSchema.safeParse({ ...base, criticality: "5" }).success).toBe(false);
  });
});

describe("helpers", () => {
  it("clamps floor plan positions to 0–100 %", () => {
    expect(clampPercent(-3)).toBe(0);
    expect(clampPercent(140)).toBe(100);
    expect(clampPercent(33.3333)).toBe(33.33);
    expect(clampPercent(Number.NaN)).toBe(0);
  });
  it("builds the public QR url", () => {
    expect(assetQrUrl("https://app.example.de/", "AbCdEfGh23456789")).toBe("https://app.example.de/qr/AbCdEfGh23456789");
  });
  it("knows valid criticalities", () => {
    expect(isCriticality(4)).toBe(true);
    expect(isCriticality(0)).toBe(false);
  });
});

describe("hierarchy", () => {
  const rows = [
    { id: "m1", parent_id: "l1", number: "M-10", name: "B", status: "stopped" as const, criticality: 2 },
    { id: "site", parent_id: null, number: "WERK", name: "Werk", status: "in_operation" as const, criticality: 3 },
    { id: "l1", parent_id: "site", number: "L1", name: "Linie", status: "in_operation" as const, criticality: 3 },
    { id: "m2", parent_id: "l1", number: "M-9", name: "A", status: "in_operation" as const, criticality: 1 },
    { id: "orphan", parent_id: "missing", number: "X", name: "X", status: "restricted" as const, criticality: 1 },
  ];
  it("builds a sorted forest", () => {
    const tree = buildTree(rows, compareAssets("number"));
    expect(tree.map((n) => n.id)).toEqual(["site", "orphan"]);
    expect(tree[0]!.children[0]!.children.map((n) => n.number)).toEqual(["M-9", "M-10"]); // numeric collation
  });
  it("sorts by status with stopped first", () => {
    expect([...rows].sort(compareAssets("status"))[0]!.id).toBe("m1");
    expect([...rows].sort(compareAssets("criticality", "desc"))[0]!.criticality).toBe(3);
  });
  it("collects descendants", () => {
    expect([...descendantIds(rows, "site")].sort()).toEqual(["l1", "m1", "m2", "site"]);
    expect([...descendantIds(rows, "m1")]).toEqual(["m1"]);
  });
});
