/** Web sidebar (SPEC 6). `key` doubles as i18n key. */
export const webNavigation = [
  { key: "reports", href: "/", label: "Berichte" },
  { key: "requests", href: "/requests", label: "Meldungen" },
  { key: "workOrders", href: "/work-orders", label: "Aufträge" },
  { key: "plans", href: "/plans", label: "Wartungspläne" },
  { key: "schedule", href: "/schedule", label: "Planungsansicht" },
  { key: "assets", href: "/assets", label: "Anlagen" },
  { key: "parts", href: "/parts", label: "Ersatzteile" },
  { key: "files", href: "/files", label: "Dateien" },
  { key: "dashboard", href: "/dashboard", label: "Dashboard" },
  { key: "templates", href: "/templates", label: "Vorlagen" },
  { key: "settings", href: "/settings", label: "Einstellungen" },
] as const;
export type WebNavKey = (typeof webNavigation)[number]["key"];

/** Mobile bottom tabs (SPEC 6). */
export const mobileTabs = [
  { key: "work-orders", label: "Aufträge" },
  { key: "assets", label: "Anlagen" },
  { key: "report", label: "Melden" },
  { key: "search", label: "Suche" },
  { key: "profile", label: "Profil" },
] as const;
