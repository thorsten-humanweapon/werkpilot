import { z } from "zod";
import { roleSchema } from "./roles";

export const loginSchema = z.object({
  email: z.email({ error: "Bitte eine gültige E-Mail-Adresse eingeben." }),
  password: z.string().min(8, { error: "Das Passwort muss mindestens 8 Zeichen haben." }),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const workspaceSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(120),
  locale: z.string().default("de"),
  currency: z.string().length(3).default("EUR"),
  default_hourly_rate: z.number().nonnegative().default(65),
  /** Public request form: e-mail mandatory (SPEC 13 default: optional). */
  request_email_required: z.boolean().default(false),
});
export type Workspace = z.infer<typeof workspaceSchema>;

export const profileSchema = z.object({
  id: z.uuid(),
  workspace_id: z.uuid(),
  full_name: z.string().min(1).max(120),
  job_title: z.string().max(80).nullable(),
  hourly_rate: z.number().nonnegative().nullable(),
  role: roleSchema,
  avatar_url: z.string().nullable(),
});
export type Profile = z.infer<typeof profileSchema>;

export const userGroupSchema = z.object({
  id: z.uuid(),
  workspace_id: z.uuid(),
  name: z.string().min(1).max(80),
});
export type UserGroup = z.infer<typeof userGroupSchema>;

/** Effective hourly rate: user rate, falling back to the workspace default. */
export function effectiveHourlyRate(
  profile: Pick<Profile, "hourly_rate">,
  workspace: Pick<Workspace, "default_hourly_rate">,
): number {
  return profile.hourly_rate ?? workspace.default_hourly_rate;
}
