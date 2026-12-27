import { addDays, differenceInCalendarDays } from "date-fns";

import type { Session } from "../types";
import { durationMs, reachedGoal } from "./session";
import { HOUR_MS } from "./time";

// How the numbers are counted:
// - A fast belongs to the day it ended on, in the device's time zone.
// - A day is kept when a fast that reached its own goal ended on it. A fast
//   of several days also keeps the days it ran through.
// - Every stored fast counts, however short. One that should not count can be
//   deleted from the history.

type Finished = Session & { endedAt: Date };

function isFinished(session: Session): session is Finished {
  return session.endedAt !== null;
}

/** The fast that is running. Should there ever be two, the older one. */
function oldestRunning(sessions: readonly Session[]): Session | null {
  let oldest: Session | null = null;
  for (const session of sessions) {
    if (session.endedAt !== null) continue;
    if (!oldest || session.startedAt < oldest.startedAt) oldest = session;
  }
  return oldest;
}

const DAY_ZERO = new Date(2000, 0, 1);

/** Calendar days since a fixed date, so that days in a row are numbers in a row. */
function dayNumber(date: Date): number {
  return differenceInCalendarDays(date, DAY_ZERO);
}

function dayOf(number: number): Date {
  return addDays(DAY_ZERO, number);
}

/** No fast runs for a year. Anything longer is a mistyped date. */
const LONGEST_RUN_OF_DAYS = 366;

function keptDays(sessions: readonly Session[]): Set<number> {
  const kept = new Set<number>();
  for (const session of sessions) {
    if (!isFinished(session) || !reachedGoal(session, session.endedAt)) {
      continue;
    }
    const last = dayNumber(session.endedAt);
    const first = dayNumber(session.startedAt);
    if (!Number.isFinite(last) || !Number.isFinite(first)) continue;
    kept.add(last);
    // The day a long fast started on is left to whatever ended that day.
    const from = Math.max(first + 1, last - LONGEST_RUN_OF_DAYS);
    for (let day = from; day < last; day++) kept.add(day);
  }
  return kept;
}

interface Run {
  first: number;
  last: number;
}

const lengthOf = (run: Run) => run.last - run.first + 1;

/**
 * The run of kept days that is still alive: it reaches today, or it reaches
 * the last day that is already decided.
 *
 * Today is never a miss while it lasts, and neither are the days a running
 * fast has been going through: a three day fast keeps them all the moment it
 * reaches its goal, so until then they neither add to a streak nor end it.
 */
function liveRun(
  kept: ReadonlySet<number>,
  sessions: readonly Session[],
  now: Date,
): Run | null {
  const today = dayNumber(now);
  let undecidedFrom = today;
  const running = oldestRunning(sessions);
  if (running) {
    const started = dayNumber(running.startedAt);
    if (Number.isFinite(started)) {
      undecidedFrom = Math.min(
        today,
        Math.max(started + 1, today - LONGEST_RUN_OF_DAYS),
      );
    }
  }

  let last = today;
  while (last >= undecidedFrom && !kept.has(last)) last--;
  if (!kept.has(last)) return null;

  let first = last;
  while (kept.has(first - 1)) first--;
  return { first, last };
}

export interface Streak {
  /** Days in a row with the goal reached, up to now. */
  days: number;
  /** The first of those days, or null when there is no streak. */
  since: Date | null;
}

export function currentStreak(
  sessions: readonly Session[],
  now: Date,
): Streak {
  const run = liveRun(keptDays(sessions), sessions, now);
  if (!run) return { days: 0, since: null };
  return { days: lengthOf(run), since: dayOf(run.first) };
}

export interface BestStreak {
  days: number;
  /** The last day of the streak, or null when there has never been one. */
  endedOn: Date | null;
  /** True when the best streak is the one still going. */
  current: boolean;
}

/** The longest streak there has been. Of two equally long ones, the later. */
export function bestStreak(
  sessions: readonly Session[],
  now: Date,
): BestStreak {
  const kept = keptDays(sessions);
  let best: Run | null = null;
  let run: Run | null = null;
  for (const day of [...kept].sort((a, b) => a - b)) {
    const previous: Run | null = run;
    const current: Run =
      previous !== null && day === previous.last + 1
        ? { first: previous.first, last: day }
        : { first: day, last: day };
    run = current;
    if (!best || lengthOf(current) >= lengthOf(best)) best = current;
  }
  if (!best) return { days: 0, endedOn: null, current: false };

  const live = liveRun(kept, sessions, now);
  return {
    days: lengthOf(best),
    endedOn: dayOf(best.last),
    current: live !== null && live.last === best.last,
  };
}

export interface RecentSummary {
  /** Fasts that ended within the period. */
  fasts: number;
  /** How many of them reached their goal. */
  reached: number;
  /** Their average length, or null when there were none. */
  averageMs: number | null;
}

/** The fasts that ended in the last `days` days, counted back from now. */
export function recentSummary(
  sessions: readonly Session[],
  now: Date,
  days = 30,
): RecentSummary {
  const from = now.getTime() - days * 24 * HOUR_MS;
  let fasts = 0;
  let reached = 0;
  let totalMs = 0;
  for (const session of sessions) {
    if (!isFinished(session)) continue;
    const ended = session.endedAt.getTime();
    if (!(ended > from && ended <= now.getTime())) continue;
    fasts++;
    totalMs += durationMs(session, now);
    if (reachedGoal(session, now)) reached++;
  }
  return { fasts, reached, averageMs: fasts === 0 ? null : totalMs / fasts };
}

export interface LongestFast {
  ms: number;
  endedAt: Date;
}

/** The longest finished fast. Of two equally long ones, the later. */
export function longestFast(sessions: readonly Session[]): LongestFast | null {
  let longest: LongestFast | null = null;
  for (const session of sessions) {
    if (!isFinished(session)) continue;
    const ms = durationMs(session, session.endedAt);
    if (
      !longest ||
      ms > longest.ms ||
      (ms === longest.ms && session.endedAt > longest.endedAt)
    ) {
      longest = { ms, endedAt: session.endedAt };
    }
  }
  return longest;
}

export interface DayOfFasting {
  /** Midnight at the start of the day. */
  day: Date;
  /**
   * finished: the longest fast that ended that day.
   * running: no fast has ended today, but one is going.
   * none: nothing to show.
   */
  kind: "finished" | "running" | "none";
  /** How long that fast lasted, or has lasted so far. */
  ms: number;
  goalHours: number | null;
  reached: boolean;
}

/** One entry for each of the last `count` days, today last. */
export function lastDays(
  sessions: readonly Session[],
  now: Date,
  count = 7,
): DayOfFasting[] {
  const today = dayNumber(now);
  const days: DayOfFasting[] = [];
  for (let number = today - count + 1; number <= today; number++) {
    days.push({
      day: dayOf(number),
      kind: "none",
      ms: 0,
      goalHours: null,
      reached: false,
    });
  }
  const entryFor = (number: number) => days[number - (today - count + 1)];

  for (const session of sessions) {
    if (!isFinished(session)) continue;
    const entry = entryFor(dayNumber(session.endedAt));
    if (!entry) continue;
    const ms = durationMs(session, session.endedAt);
    if (entry.kind === "finished" && ms <= entry.ms) continue;
    entry.kind = "finished";
    entry.ms = ms;
    entry.goalHours = session.goalHours;
    entry.reached = reachedGoal(session, session.endedAt);
  }

  const todayEntry = entryFor(today);
  const running = oldestRunning(sessions);
  if (todayEntry && todayEntry.kind === "none" && running) {
    todayEntry.kind = "running";
    todayEntry.ms = durationMs(running, now);
    todayEntry.goalHours = running.goalHours;
    todayEntry.reached = reachedGoal(running, now);
  }
  return days;
}
