// Keep the same calendar and clock on the server and in every student's browser.
// Stored instants stay in UTC; only their display and calendar-day boundaries use IST.
export const INDIA_TIME_ZONE = "Asia/Kolkata";
const INDIA_OFFSET_MS = 330 * 60_000;
export type DateInput = string | number | Date | null | undefined;

export function dateFrom(value: DateInput): Date {
  if (value == null || value === "") return new Date(NaN);
  if (typeof value === "string") {
    // A calendar date is not an instant. Keep its day, even on a browser outside India.
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T00:00:00+05:30`);
    // Older database exports can omit the UTC suffix. Never interpret those in the browser's zone.
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(value) && !/(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(value)) {
      return new Date(`${value.replace(" ", "T")}Z`);
    }
  }
  return new Date(value);
}

export function formatDateIST(value: DateInput, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  const date = dateFrom(value);
  if (!Number.isFinite(date.getTime())) return "—";
  const hasTime = options.hour !== undefined || options.minute !== undefined || options.second !== undefined;
  return date.toLocaleDateString("en-IN", {
    ...options,
    ...(hasTime ? { hour12: true, timeZoneName: "short" } : {}),
    timeZone: INDIA_TIME_ZONE,
  });
}

export function formatDateTimeIST(value: DateInput, options: Intl.DateTimeFormatOptions = {}): string {
  const date = dateFrom(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    ...options, hour12: true, timeZone: INDIA_TIME_ZONE, timeZoneName: "short",
  });
}

export function formatTimeIST(value: DateInput, options: Intl.DateTimeFormatOptions = {}): string {
  const date = dateFrom(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit", ...options,
    hour12: true, timeZone: INDIA_TIME_ZONE, timeZoneName: "short",
  });
}

/** A calendar key for filtering and grouping records, including historical timestamps. */
export function indiaDay(value: DateInput = new Date()): string {
  const date = dateFrom(value);
  return Number.isFinite(date.getTime()) ? new Date(date.getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 10) : "";
}

export function indiaHour(value: DateInput = new Date()): number {
  return new Date(dateFrom(value).getTime() + INDIA_OFFSET_MS).getUTCHours();
}
