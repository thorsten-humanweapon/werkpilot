import { describe, expect, it } from "vitest";
import {
  assetStatusAfterCompletion,
  canTransitionWorkOrder,
  completionBlockers,
  formatMinutes,
  formatStopwatch,
  isOverdue,
  isProcedureComplete,
  isStepFilled,
  labourCost,
  parseDecimal,
  procedureStates,
  procedureTemplateSchema,
  timeEntryFormSchema,
  timerMinutes,
  todayInBerlin,
  workOrderFormSchema,
  type StepValue,
} from "./workOrders";

const check = (v: StepValue["check_result"] = null, required = true): StepValue => ({ field_type: "check", required, check_result: v });
const sig = (url: string | null = null): StepValue => ({ field_type: "signature", required: true, signature_url: url });

describe("work order status", () => {
  it("follows open → in_progress → done | cancelled", () => {
    expect(canTransitionWorkOrder("open", "in_progress")).toBe(true);
    expect(canTransitionWorkOrder("in_progress", "done")).toBe(true);
    expect(canTransitionWorkOrder("open", "done")).toBe(false);
    expect(canTransitionWorkOrder("open", "cancelled")).toBe(true);
    expect(canTransitionWorkOrder("done", "in_progress")).toBe(false);
  });
  it("lets only admins reopen", () => {
    expect(canTransitionWorkOrder("done", "in_progress", { isAdmin: true })).toBe(true);
    expect(canTransitionWorkOrder("cancelled", "open", { isAdmin: true })).toBe(true);
  });
  it("flags overdue open orders only", () => {
    expect(isOverdue("2026-12-01", "open", "2026-12-09")).toBe(true);
    expect(isOverdue("2026-12-09", "open", "2026-12-09")).toBe(false);
    expect(isOverdue("2026-12-01", "done", "2026-12-09")).toBe(false);
    expect(isOverdue(null, "open", "2026-12-09")).toBe(false);
  });
  it("computes today in Berlin", () => {
    expect(todayInBerlin(new Date("2026-12-09T23:30:00Z"))).toBe("2026-12-10");
  });
});

describe("procedures", () => {
  it("knows when a step is filled", () => {
    expect(isStepFilled(check("na"))).toBe(true);
    expect(isStepFilled(check())).toBe(false);
    expect(isStepFilled({ field_type: "number", required: true, number_value: 0 })).toBe(true);
    expect(isStepFilled({ field_type: "text", required: true, text_value: "  " })).toBe(false);
    expect(isStepFilled({ field_type: "photo", required: false, photo_url: "ws/x.png" })).toBe(true);
  });
  it("needs only the required steps, or all if none is required", () => {
    expect(isProcedureComplete([check("ok"), check(null, false)])).toBe(true);
    expect(isProcedureComplete([check(null, false), check("ok", false)])).toBe(false);
  });
  it("locks release checklists until all other procedures are done", () => {
    const work = { is_release: false, steps: [check()] };
    const release = { is_release: true, steps: [check("ok"), sig()] };
    expect(procedureStates([work, release])).toEqual(["open", "locked"]);
    expect(procedureStates([{ is_release: false, steps: [check("ok")] }, release])).toEqual(["done", "open"]);
  });
  it("blocks completion without required steps or release signature", () => {
    expect(completionBlockers([{ is_release: false, steps: [check()] }])).toEqual(["required_steps"]);
    expect(completionBlockers([{ is_release: true, steps: [{ ...sig(), required: false }] }])).toEqual(["release_signature"]);
    expect(completionBlockers([{ is_release: false, steps: [check("ok")] }, { is_release: true, steps: [sig("ws/s.png")] }])).toEqual([]);
    expect(completionBlockers([])).toEqual([]);
  });
});

describe("asset status after completion", () => {
  it("returns to operation unless another open order still reports a stop", () => {
    expect(assetStatusAfterCompletion("stopped", [])).toBe("in_operation");
    expect(assetStatusAfterCompletion("stopped", ["restricted", null])).toBe("restricted");
    expect(assetStatusAfterCompletion("restricted", ["stopped"])).toBe("stopped");
  });
  it("leaves the asset alone for orders without a reported problem", () => {
    expect(assetStatusAfterCompletion(null, [])).toBeNull();
    expect(assetStatusAfterCompletion("running", [])).toBeNull();
  });
});

describe("time", () => {
  it("formats minutes and stopwatch", () => {
    expect(formatMinutes(95)).toBe("1 h 35 min");
    expect(formatMinutes(30)).toBe("30 min");
    expect(formatMinutes(120)).toBe("2 h");
    expect(formatStopwatch(3909)).toBe("01:05:09");
  });
  it("books at least one minute", () => {
    expect(timerMinutes("2026-12-09T10:00:00Z", "2026-12-09T10:00:10Z")).toBe(1);
    expect(timerMinutes("2026-12-09T10:00:00Z", "2026-12-09T11:35:20Z")).toBe(95);
  });
  it("computes labour cost", () => {
    expect(labourCost(90, 62)).toBe(93);
    expect(labourCost(90, null)).toBe(0);
  });
  it("parses German decimals", () => {
    expect(parseDecimal("2,5")).toBe(2.5);
    expect(parseDecimal(" 3 ")).toBe(3);
    expect(parseDecimal("abc")).toBeNull();
    expect(parseDecimal("")).toBeNull();
  });
});

describe("forms", () => {
  it("validates the work order form", () => {
    const ok = workOrderFormSchema.safeParse({ subject: " Lager tauschen ", type: "repair", priority: "high", asset_id: "", estimated_minutes: "90",
      assigned_user_ids: [], start_date: "2026-12-10", due_date: "2026-12-12" });
    expect(ok.success && ok.data).toMatchObject({ subject: "Lager tauschen", asset_id: null, estimated_minutes: 90 });
    const bad = workOrderFormSchema.safeParse({ subject: "x", type: "repair", priority: "high", start_date: "2026-12-10", due_date: "2026-12-01" });
    expect(bad.success).toBe(false);
  });
  it("validates time bookings", () => {
    expect(timeEntryFormSchema.safeParse({ user_id: "10000000-0000-4000-8000-000000000002", date: "2026-12-09", start_time: "07:30", minutes: "45" }).success).toBe(true);
    expect(timeEntryFormSchema.safeParse({ user_id: "10000000-0000-4000-8000-000000000002", date: "2026-12-09", start_time: "25:00", minutes: "45" }).success).toBe(false);
  });
  it("requires a signature step in release templates and drops units of non-number steps", () => {
    const release = procedureTemplateSchema.safeParse({ name: "Freigabe", is_release: true, steps: [{ title: "OK", field_type: "check", unit: "bar" }] });
    expect(release.success).toBe(false);
    const ok = procedureTemplateSchema.safeParse({ name: "Prüfung", steps: [{ title: "OK", field_type: "check", unit: "bar" }] });
    expect(ok.success && ok.data.steps[0]!.unit).toBeNull();
  });
});
