/**
 * AI agent package (filled in M7). Calls happen server-side only (Edge Function `ai-chat`).
 */
export const DEFAULT_AI_MODEL = "claude-sonnet-5-5";

export const proposalKinds = [
  "asset",
  "work_order_from_request",
  "assignment",
  "part_action",
  "time_entry",
  "note",
  "procedure",
  "step_results",
  "maintenance_plan",
] as const;
export type ProposalKind = (typeof proposalKinds)[number];
