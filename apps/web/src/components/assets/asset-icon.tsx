import { Cog, Factory, MapPin, Package, Warehouse, Workflow, Wrench, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Icons for asset types (asset_types.icon holds a lucide name). */
const icons: Record<string, LucideIcon> = {
  "map-pin": MapPin,
  warehouse: Warehouse,
  package: Package,
  workflow: Workflow,
  cog: Cog,
  wrench: Wrench,
  factory: Factory,
};
export const assetIconNames = Object.keys(icons);

export function AssetIcon({ icon, category, className }: { icon?: string | null; category?: string; className?: string }) {
  const Icon = (icon && icons[icon]) || (category === "location" ? MapPin : Cog);
  return <Icon className={cn("h-4 w-4 shrink-0 text-neutral-600", className)} aria-hidden />;
}
