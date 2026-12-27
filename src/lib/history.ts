import { startOfMonth } from "date-fns";

import type { Session } from "../types";

export interface MonthOfFasts {
  /** The first moment of the month. */
  month: Date;
  /** Newest first. */
  fasts: Session[];
}

/**
 * The fasts for the History screen: newest first, split by month.
 *
 * A fast is listed under the month it ended in, which is also the day it
 * counts for in the statistics. A running fast has not ended yet, so it is
 * placed as if it ended now, ahead of anything else from the same moment.
 */
export function byMonth(
  sessions: readonly Session[],
  now: Date,
): MonthOfFasts[] {
  const end = (session: Session) => session.endedAt ?? now;
  const sorted = [...sessions].sort(
    (a, b) =>
      end(b).getTime() - end(a).getTime() ||
      Number(b.endedAt === null) - Number(a.endedAt === null) ||
      b.startedAt.getTime() - a.startedAt.getTime() ||
      b.id - a.id,
  );

  const months: MonthOfFasts[] = [];
  for (const session of sorted) {
    const month = startOfMonth(end(session));
    const last = months[months.length - 1];
    if (last && last.month.getTime() === month.getTime()) {
      last.fasts.push(session);
    } else {
      months.push({ month, fasts: [session] });
    }
  }
  return months;
}
