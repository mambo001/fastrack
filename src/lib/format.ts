import { differenceInCalendarDays, format } from "date-fns";

import { HOUR_MS } from "./time";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * HOUR_MS;

/**
 * A length of time in hours and minutes: "16h 32m", or "42m" under an hour.
 *
 * Seconds are dropped, which suits time that has passed. A time left to go
 * wants `round: "up"`, so that the two always add up to the goal: 11h 12m
 * done and 4h 47m 15s left read as "11h 12m" and "4h 48m".
 */
export function formatSpan(ms: number, round: "down" | "up" = "down"): string {
  const exact = Number.isFinite(ms) ? Math.max(0, ms) / MINUTE_MS : 0;
  const total = round === "up" ? Math.ceil(exact) : Math.floor(exact);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

/** How long ago something was: "just now", "2h 14m ago", "3 days ago". */
export function formatAgo(ms: number): string {
  if (!(ms >= MINUTE_MS)) return "just now";
  if (ms < 2 * DAY_MS) return `${formatSpan(ms)} ago`;
  return `${Math.floor(ms / DAY_MS)} days ago`;
}

/** One bad date must not take the whole screen down with it. */
function safeFormat(date: Date, pattern: string): string {
  return Number.isNaN(date.getTime()) ? "unknown time" : format(date, pattern);
}

/** A time of day: "8:10 PM". */
export function formatTime(date: Date): string {
  return safeFormat(date, "h:mm a");
}

/**
 * A day and a time close to `now`: "Sat 8:10 PM". A week or more away the
 * weekday alone could mean two days, so the date takes its place:
 * "19 Dec, 8:10 PM".
 */
export function formatMoment(date: Date, now: Date): string {
  const daysApart = Math.abs(differenceInCalendarDays(date, now));
  return safeFormat(date, daysApart < 7 ? "EEE h:mm a" : "d MMM, h:mm a");
}

/** The day of the week on its own: "Sat". */
export function formatWeekday(date: Date): string {
  return safeFormat(date, "EEE");
}

/** A day within a known month or year: "Sat 26 Dec". */
export function formatDay(date: Date): string {
  return safeFormat(date, "EEE d MMM");
}

/** A day on its own: "8 Dec 2026". */
export function formatDate(date: Date): string {
  return safeFormat(date, "d MMM yyyy");
}

/** "December 2026" */
export function formatMonth(date: Date): string {
  return safeFormat(date, "MMMM yyyy");
}

/** What a datetime-local field shows for a date, to the minute. */
export function toInputValue(date: Date): string {
  return Number.isNaN(date.getTime()) ? "" : format(date, "yyyy-MM-dd'T'HH:mm");
}

/**
 * The date a datetime-local field stands for, in the device's own time zone.
 * An empty field gives an invalid date.
 *
 * The parts are read one by one. Browsers have not always agreed on whether
 * a time without a zone is local, and a fast must not move by hours over it.
 */
export function fromInputValue(value: string): Date {
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(
    value,
  );
  if (!parts) return new Date(Number.NaN);
  // The seconds are only there when the field was given some.
  const [year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0] = parts
    .slice(1)
    .map((part) => Number(part ?? 0));
  return new Date(year, month - 1, day, hour, minute, second);
}
