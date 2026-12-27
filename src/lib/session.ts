import type { Session } from "../types";
import { HOUR_MS } from "./time";

/** The moment a fast reaches its goal. */
export function goalTime(
  session: Pick<Session, "startedAt" | "goalHours">,
): Date {
  return new Date(session.startedAt.getTime() + session.goalHours * HOUR_MS);
}

/**
 * How long a fast lasted, or has lasted by `now` while it is still running.
 * Never negative: an end that is not after the start counts as no time at all.
 */
export function durationMs(
  session: Pick<Session, "startedAt" | "endedAt">,
  now: Date,
): number {
  const end = session.endedAt ?? now;
  const length = end.getTime() - session.startedAt.getTime();
  return Number.isFinite(length) ? Math.max(0, length) : 0;
}

/** Whether a fast has lasted at least as long as its goal. */
export function reachedGoal(
  session: Pick<Session, "startedAt" | "endedAt" | "goalHours">,
  now: Date,
): boolean {
  return durationMs(session, now) >= session.goalHours * HOUR_MS;
}

/** What is wrong with a fast's times, and which of the two it is about. */
export interface TimeProblem {
  field: "startedAt" | "endedAt";
  message: string;
}

/** Why a fast's times cannot be saved, or null when they are fine. */
export function findTimeProblem(
  { startedAt, endedAt }: Pick<Session, "startedAt" | "endedAt">,
  now: Date,
): TimeProblem | null {
  const about = (
    field: TimeProblem["field"],
    message: string,
  ): TimeProblem => ({ field, message });

  if (Number.isNaN(startedAt.getTime())) {
    return about("startedAt", "Enter a start time.");
  }
  if (startedAt > now) {
    return about("startedAt", "The start time cannot be in the future.");
  }
  if (endedAt === null) return null;
  if (Number.isNaN(endedAt.getTime())) {
    return about("endedAt", "Enter an end time.");
  }
  if (endedAt > now) {
    return about("endedAt", "The end time cannot be in the future.");
  }
  if (endedAt <= startedAt) {
    return about("endedAt", "The end time must be after the start time.");
  }
  return null;
}

/** The message of findTimeProblem, for callers that only report it. */
export function validateTimes(
  times: Pick<Session, "startedAt" | "endedAt">,
  now: Date,
): string | null {
  return findTimeProblem(times, now)?.message ?? null;
}
