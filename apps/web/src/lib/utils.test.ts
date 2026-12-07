import { describe, expect, it } from "vitest";
import { isNavActive, safeNext } from "./utils";
import { isPublicPath } from "./supabase/middleware";

describe("isNavActive", () => {
  it("matches root exactly", () => {
    expect(isNavActive("/", "/")).toBe(true);
    expect(isNavActive("/", "/assets")).toBe(false);
  });
  it("matches nested routes", () => {
    expect(isNavActive("/assets", "/assets/123")).toBe(true);
    expect(isNavActive("/plans", "/plansx")).toBe(false);
  });
});

describe("safeNext", () => {
  it("rejects external redirects", () => {
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("/assets")).toBe("/assets");
  });
});

describe("isPublicPath", () => {
  it("keeps login and public QR pages open", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/qr/abc")).toBe(true);
    expect(isPublicPath("/assets")).toBe(false);
    expect(isPublicPath("/loginx")).toBe(false);
  });
});
