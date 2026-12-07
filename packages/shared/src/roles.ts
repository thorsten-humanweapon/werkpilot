import { z } from "zod";

export const roles = ["admin", "planner", "technician"] as const;
export const roleSchema = z.enum(roles);
export type Role = z.infer<typeof roleSchema>;

export const roleLabels: Record<Role, string> = {
  admin: "Admin",
  planner: "Planer",
  technician: "Techniker",
};

/** Coarse permissions for M0. Finer rules follow with each module. */
export type Permission =
  | "workspace.manage"
  | "members.manage"
  | "groups.manage"
  | "masterdata.manage"
  | "workorders.plan"
  | "workorders.execute";

const matrix: Record<Role, readonly Permission[]> = {
  admin: [
    "workspace.manage",
    "members.manage",
    "groups.manage",
    "masterdata.manage",
    "workorders.plan",
    "workorders.execute",
  ],
  planner: ["masterdata.manage", "workorders.plan", "workorders.execute"],
  technician: ["workorders.execute"],
};

export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return matrix[role].includes(permission);
}
