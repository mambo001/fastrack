import type { Session } from "../types";
import { HOUR_MS } from "./time";

/** The moment a fast reaches its goal. */
export function goalTime(
  session: Pick<Session, "startedAt" | "goalHours">,
): Date {
  return new Date(session.startedAt.getTime() + session.goalHours * HOUR_MS);
}
