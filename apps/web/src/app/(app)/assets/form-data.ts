import "server-only";
import { buildTree, compareAssets, descendantIds, type TreeNode } from "@werkpilot/shared";
import { createClient } from "@/lib/supabase/server";

type Row = { id: string; parent_id: string | null; number: string; name: string; status: "in_operation" | "restricted" | "stopped"; criticality: number };

/** Options for the asset form: parents as indented tree (without the asset itself and its descendants). */
export async function loadFormOptions(excludeId?: string) {
  const supabase = await createClient();
  const [{ data: assets }, { data: types }, { data: groups }] = await Promise.all([
    supabase.from("assets").select("id, parent_id, number, name, status, criticality").order("number"),
    supabase.from("asset_types").select("id, name").order("name"),
    supabase.from("user_groups").select("id, name").order("name"),
  ]);
  const rows = (assets ?? []) as Row[];
  const excluded = excludeId ? descendantIds(rows, excludeId) : new Set<string>();
  const parents: { id: string; label: string }[] = [];
  const walk = (nodes: TreeNode<Row>[], depth: number) => {
    for (const n of nodes) {
      if (excluded.has(n.id)) continue;
      parents.push({ id: n.id, label: `${"  ".repeat(depth)}${depth ? "└ " : ""}${n.name} (${n.number})` });
      walk(n.children, depth + 1);
    }
  };
  walk(buildTree(rows, compareAssets("name")), 0);
  return {
    parents,
    types: (types ?? []).map((t) => ({ id: t.id, label: t.name })),
    groups: (groups ?? []).map((g) => ({ id: g.id, label: g.name })),
  };
}
