import type { Session } from "../types";
import { HOUR_MS } from "./time";

/** The moment a fast reaches its goal. */
export function goalTime(
  session: Pick<Session, "startedAt" | "goalHours">,
): Date {
  return new Date(session.startedAt.getTime() + session.goalHours * HOUR_MS);
}

/** Why a fast's times cannot be saved, or null when they are fine. */
export function validateTimes(
  { startedAt, endedAt }: Pick<Session, "startedAt" | "endedAt">,
  now: Date,
): string | null {
  if (Number.isNaN(startedAt.getTime())) return "Enter a start time.";
  if (startedAt > now) return "The start time cannot be in the future.";
  if (endedAt === null) return null;
  if (Number.isNaN(endedAt.getTime())) return "Enter an end time.";
  if (endedAt > now) return "The end time cannot be in the future.";
  if (endedAt <= startedAt) {
    return "The end time must be after the start time.";
  }
  return null;
}
