export const TIME_ZONE = "Europe/Berlin";
export const DEFAULT_LOCALE = "de";

/** Formats as `TT.MM.JJJJ, HH:mm` in Europe/Berlin. */
export function formatDateTime(value: Date | string, locale = DEFAULT_LOCALE): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale, {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

/** Formats as `TT.MM.JJJJ` in Europe/Berlin. */
export function formatDate(value: Date | string, locale = DEFAULT_LOCALE): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale, {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

/** First name for greetings like „Willkommen zurück, {Vorname}". */
export function firstName(fullName: string | null | undefined): string {
  return (fullName ?? "").trim().split(/\s+/)[0] ?? "";
}
