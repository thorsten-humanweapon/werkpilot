import { describe, expect, it } from "vitest";
import { can } from "./roles";

describe("can", () => {
  it("grants admins everything", () => {
    expect(can("admin", "workspace.manage")).toBe(true);
    expect(can("admin", "workorders.execute")).toBe(true);
  });
  it("lets planners plan but not manage the workspace", () => {
    expect(can("planner", "workorders.plan")).toBe(true);
    expect(can("planner", "members.manage")).toBe(false);
  });
  it("restricts technicians to execution", () => {
    expect(can("technician", "workorders.execute")).toBe(true);
    expect(can("technician", "workorders.plan")).toBe(false);
  });
  it("denies without a role", () => {
    expect(can(null, "workorders.execute")).toBe(false);
  });
});
