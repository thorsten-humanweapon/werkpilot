import { describe, expect, it } from "vitest";
import {
  assetStatusAfterReport,
  canTransitionWorkRequest,
  checkRequestFiles,
  draftWorkOrderFromRequest,
  parseWorkRequestForm,
} from "./workRequests";

function form(entries: [string, string][]) {
  return {
    get: (k: string) => entries.find(([key]) => key === k)?.[1] ?? null,
    getAll: (k: string) => entries.filter(([key]) => key === k).map(([, v]) => v),
  };
}

describe("parseWorkRequestForm", () => {
  it("accepts a valid anonymous report and normalises values", () => {
    const r = parseWorkRequestForm(
      form([
        ["reported_asset_status", "stopped"],
        ["failure_types", "mechanical"],
        ["failure_types", "mechanical"],
        ["failure_types", "electrical"],
        ["description", "  Band steht  "],
        ["email", "Max@Example.de"],
      ]),
    );
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.failure_types).toEqual(["mechanical", "electrical"]);
      expect(r.data.description).toBe("Band steht");
      expect(r.data.email).toBe("max@example.de");
    }
  });

  it("e-mail is optional by default", () => {
    const r = parseWorkRequestForm(form([["reported_asset_status", "running"], ["failure_types", "other"], ["description", "x"]]));
    expect(r.success && r.data.email).toBe(null);
  });

  it("requires the e-mail when the workspace says so", () => {
    const r = parseWorkRequestForm(form([["reported_asset_status", "running"], ["failure_types", "other"], ["description", "x"]]), {
      emailRequired: true,
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.fieldErrors.email).toBeTruthy();
  });

  it("reports missing fields and the 1000 character limit", () => {
    const r = parseWorkRequestForm(form([["description", "a".repeat(1001)]]));
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(Object.keys(r.fieldErrors).sort()).toEqual(["description", "failure_types", "reported_asset_status"]);
      expect(r.fieldErrors.description).toContain("1000");
    }
  });

  it("rejects an invalid e-mail", () => {
    const r = parseWorkRequestForm(form([["reported_asset_status", "running"], ["failure_types", "other"], ["description", "x"], ["email", "kein-mail"]]));
    expect(r.success).toBe(false);
  });
});

describe("checkRequestFiles", () => {
  it("allows up to 3 images/videos of max. 20 MB", () => {
    expect(checkRequestFiles([{ size: 1000, type: "image/jpeg" }, { size: 20 * 1024 * 1024, type: "video/mp4" }])).toBe(null);
  });
  it("rejects too many, too large and wrong types", () => {
    const img = { size: 1, type: "image/png" };
    expect(checkRequestFiles([img, img, img, img])).toBe("tooManyFiles");
    expect(checkRequestFiles([{ size: 20 * 1024 * 1024 + 1, type: "image/png" }])).toBe("fileTooLarge");
    expect(checkRequestFiles([{ size: 10, type: "application/pdf" }])).toBe("fileType");
  });
});

describe("status rules (SPEC 8)", () => {
  it("allows only new → approved|rejected and approved → done", () => {
    expect(canTransitionWorkRequest("new", "approved")).toBe(true);
    expect(canTransitionWorkRequest("new", "rejected")).toBe(true);
    expect(canTransitionWorkRequest("approved", "done")).toBe(true);
    expect(canTransitionWorkRequest("new", "done")).toBe(false);
    expect(canTransitionWorkRequest("rejected", "approved")).toBe(false);
    expect(canTransitionWorkRequest("done", "new")).toBe(false);
  });

  it("approved reports set the asset status", () => {
    expect(assetStatusAfterReport("in_operation", "stopped")).toBe("stopped");
    expect(assetStatusAfterReport("in_operation", "restricted")).toBe("restricted");
    expect(assetStatusAfterReport("stopped", "restricted")).toBe("stopped");
    expect(assetStatusAfterReport("restricted", "running")).toBe("restricted");
    expect(assetStatusAfterReport("in_operation", "running")).toBe("in_operation");
  });
});

describe("draftWorkOrderFromRequest", () => {
  const asset = { name: "Palettierer", criticality: 3, responsible_group_id: "g1" };

  it("builds subject from the first sentence and picks group and repair type", () => {
    const d = draftWorkOrderFromRequest({
      description: "Greiferkopf fährt nicht hoch. Versand staut sich.",
      reported_asset_status: "stopped",
      failure_types: ["mechanical"],
      asset,
    });
    expect(d).toMatchObject({ subject: "Palettierer: Greiferkopf fährt nicht hoch", type: "repair", group_id: "g1", priority: "urgent" });
    expect(d.description).toBe("Greiferkopf fährt nicht hoch. Versand staut sich.");
  });

  it("derives priority from reported status and criticality", () => {
    const p = (s: "running" | "restricted" | "stopped", criticality: number) =>
      draftWorkOrderFromRequest({ description: "x", reported_asset_status: s, failure_types: ["other"], asset: { ...asset, criticality } }).priority;
    expect(p("stopped", 4)).toBe("urgent");
    expect(p("stopped", 2)).toBe("high");
    expect(p("restricted", 3)).toBe("high");
    expect(p("restricted", 1)).toBe("medium");
    expect(p("running", 4)).toBe("low");
  });

  it("does not repeat the asset name and keeps colons inside the sentence", () => {
    const d = draftWorkOrderFromRequest({
      description: "Palettierer steht: Greiferkopf fährt nicht hoch. Versand staut sich.",
      reported_asset_status: "stopped",
      failure_types: ["mechanical"],
      asset,
    });
    expect(d.subject).toBe("Palettierer steht: Greiferkopf fährt nicht hoch");
  });

  it("shortens long first sentences", () => {
    const d = draftWorkOrderFromRequest({ description: "a".repeat(150), reported_asset_status: "running", failure_types: ["other"], asset });
    expect(d.subject.length).toBeLessThanOrEqual("Palettierer: ".length + 80);
    expect(d.subject.endsWith("…")).toBe(true);
  });
});
