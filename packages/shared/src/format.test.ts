import { describe, expect, it } from "vitest";
import { firstName, formatDate, formatDateTime } from "./format";

describe("formatDateTime", () => {
  it("uses TT.MM.JJJJ, HH:mm in Europe/Berlin (winter, UTC+1)", () => {
    expect(formatDateTime("2026-01-15T08:05:00Z")).toBe("15.01.2026, 09:05");
  });
  it("respects daylight saving time (summer, UTC+2)", () => {
    expect(formatDateTime("2026-07-01T22:30:00Z")).toBe("02.07.2026, 00:30");
  });
});

describe("formatDate", () => {
  it("formats date only", () => {
    expect(formatDate("2026-12-31T23:30:00Z")).toBe("01.01.2027");
  });
});

describe("firstName", () => {
  it("returns the first token", () => {
    expect(firstName("  Anna Maria Schulz ")).toBe("Anna");
    expect(firstName(null)).toBe("");
  });
});
