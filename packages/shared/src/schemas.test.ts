import { describe, expect, it } from "vitest";
import { effectiveHourlyRate, loginSchema } from "./schemas";

describe("loginSchema", () => {
  it("accepts valid credentials", () => {
    expect(loginSchema.safeParse({ email: "a@b.de", password: "12345678" }).success).toBe(true);
  });
  it("rejects bad email and short password with German messages", () => {
    const r = loginSchema.safeParse({ email: "x", password: "1" });
    expect(r.success).toBe(false);
    const msgs = r.error!.issues.map((i) => i.message);
    expect(msgs).toContain("Bitte eine gültige E-Mail-Adresse eingeben.");
    expect(msgs).toContain("Das Passwort muss mindestens 8 Zeichen haben.");
  });
});

describe("effectiveHourlyRate", () => {
  it("prefers the user rate", () => {
    expect(effectiveHourlyRate({ hourly_rate: 80 }, { default_hourly_rate: 65 })).toBe(80);
  });
  it("falls back to the workspace default", () => {
    expect(effectiveHourlyRate({ hourly_rate: null }, { default_hourly_rate: 65 })).toBe(65);
  });
});
