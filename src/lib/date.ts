import { addDays, format, parseISO } from "date-fns";

/** Returns local calendar date formatted as YYYY-MM-DD in the user's OS timezone. */
export function getLocalDateString(date: Date = new Date()): string {
  return format(date, "yyyy-MM-dd");
}

/** Returns local YYYY-MM-DD offset by `offsetDays` from `base`. */
export function addLocalDaysString(offsetDays: number, base: Date = new Date()): string {
  return format(addDays(base, offsetDays), "yyyy-MM-dd");
}

/** Converts an ISO timestamp string to local YYYY-MM-DD safely. */
export function isoToLocalDateString(iso: string): string {
  if (!iso) return "";
  const parsed = parseISO(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso.slice(0, 10);
  }
  return format(parsed, "yyyy-MM-dd");
}
