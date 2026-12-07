/** Neutral blue-grey brand palette (SPEC 13 default). Shared by web + mobile. */
export const colors = {
  primary: { 50: "#f2f5f9", 100: "#e1e8f0", 300: "#9fb3c8", 500: "#4a6785", 600: "#3b5670", 700: "#2f455a", 900: "#1a2633" },
  neutral: { 0: "#ffffff", 50: "#f7f8fa", 100: "#eef0f3", 200: "#dde1e6", 400: "#9aa3ad", 600: "#5b6572", 800: "#2b313a", 900: "#161a20" },
  danger: "#c62828",
  warning: "#b7791f",
  success: "#2e7d32",
  info: "#2563a6",
} as const;

/** Status colors always come with text/icon (SPEC 10, accessibility). */
export const statusColors = {
  asset: { in_operation: colors.success, restricted: colors.warning, stopped: colors.danger },
  priority: { low: colors.neutral[400], medium: colors.info, high: colors.warning, urgent: colors.danger },
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 4, md: 8, lg: 12, full: 9999 } as const;
/** Minimum touch target on mobile (SPEC 10). */
export const minTouchTarget = 44;
