import { describe, expect, test } from "bun:test";

import type { Session } from "../types";
import {
  bestStreak,
  currentStreak,
  lastDays,
  longestFast,
  recentSummary,
} from "./stats";
import { HOUR_MS } from "./time";

// Everything happens in December 2026. Dates are built from local parts, so
// the tests hold in any time zone. Day 0 and below reach back into November.
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute);

let nextId = 1;
const fast = (startedAt: Date, endedAt: Date | null, goalHours = 16): Session => ({
  id: nextId++,
  goalHours,
  startedAt,
  endedAt,
});

/** An overnight fast that ends on `day` at 12:30 after `hours` hours. */
const endingOn = (day: number, hours = 16.5, goalHours = 16) => {
  const endedAt = at(day, 12, 30);
  return fast(new Date(endedAt.getTime() - hours * HOUR_MS), endedAt, goalHours);
};

const sameDay = (date: Date | null, day: number) =>
  date !== null &&
  date.getFullYear() === 2026 &&
  date.getMonth() === 11 &&
  date.getDate() === day;

describe("the current streak", () => {
  test("counts the days in a row on which a goal was reached", () => {
    const sessions = [23, 24, 25, 26, 27].map((day) => endingOn(day));
    const streak = currentStreak(sessions, at(27, 13));
    expect(streak.days).toBe(5);
    expect(sameDay(streak.since, 23)).toBe(true);
  });

  test("is not broken by a today that is not over yet", () => {
    const sessions = [
      ...[23, 24, 25, 26].map((day) => endingOn(day)),
      fast(at(26, 20), null),
    ];
    const streak = currentStreak(sessions, at(27, 9));
    expect(streak.days).toBe(4);
    expect(sameDay(streak.since, 23)).toBe(true);
  });

  test("is gone after a day without a reached goal", () => {
    const sessions = [23, 24, 25].map((day) => endingOn(day));
    expect(currentStreak(sessions, at(27, 13))).toEqual({ days: 0, since: null });
  });

  test("starts again with the next reached goal", () => {
    const sessions = [23, 24, 25, 27].map((day) => endingOn(day));
    const streak = currentStreak(sessions, at(27, 13));
    expect(streak.days).toBe(1);
    expect(sameDay(streak.since, 27)).toBe(true);
  });

  test("a fast that fell short of its goal does not keep its day", () => {
    const sessions = [endingOn(23), endingOn(24, 13), endingOn(25), endingOn(26)];
    const streak = currentStreak(sessions, at(27, 9));
    expect(streak.days).toBe(2);
    expect(sameDay(streak.since, 25)).toBe(true);
  });

  test("each fast is measured against its own goal", () => {
    // 17 hours reaches a 16 hour goal but not an 18 hour one.
    const sessions = [endingOn(25, 17, 18), endingOn(26, 17, 16)];
    expect(currentStreak(sessions, at(26, 13)).days).toBe(1);
  });

  test("a short fast does not undo a reached goal on the same day", () => {
    const sessions = [
      endingOn(26),
      fast(at(26, 14), at(26, 15)),
      endingOn(27),
    ];
    expect(currentStreak(sessions, at(27, 13)).days).toBe(2);
  });

  test("a fast of several days keeps the days it ran through", () => {
    const sessions = [
      endingOn(21),
      // 72 hours and a bit, from the 21st to the 24th.
      fast(at(21, 12), at(24, 12, 30), 72),
    ];
    const streak = currentStreak(sessions, at(24, 18));
    expect(streak.days).toBe(4);
    expect(sameDay(streak.since, 21)).toBe(true);
  });

  test("the day a long fast started on is not kept by that fast", () => {
    const sessions = [fast(at(21, 12), at(24, 12, 30), 72)];
    const streak = currentStreak(sessions, at(24, 18));
    expect(streak.days).toBe(3);
    expect(sameDay(streak.since, 22)).toBe(true);
  });

  test("a long fast that is still running neither adds days nor ends the streak", () => {
    const sessions = [endingOn(20), endingOn(21), fast(at(21, 20), null, 72)];
    const streak = currentStreak(sessions, at(24, 10));
    expect(streak.days).toBe(2);
    expect(sameDay(streak.since, 20)).toBe(true);
  });

  test("and it adds all its days once it reaches its goal", () => {
    const sessions = [
      endingOn(20),
      endingOn(21),
      fast(at(21, 20), at(24, 20, 30), 72),
    ];
    expect(currentStreak(sessions, at(24, 21)).days).toBe(5);
  });

  test("a fast that ended just before midnight belongs to that day", () => {
    const sessions = [
      fast(at(25, 7), at(25, 23, 59)),
      fast(at(26, 8), at(27, 0, 1)),
    ];
    // The 26th has no fast ending on it, so only the 27th counts.
    expect(currentStreak(sessions, at(27, 13)).days).toBe(1);
  });

  test("there is none without any fasts", () => {
    expect(currentStreak([], at(27, 13))).toEqual({ days: 0, since: null });
    expect(currentStreak([fast(at(27, 8), null)], at(27, 13))).toEqual({
      days: 0,
      since: null,
    });
  });
});

describe("the best streak", () => {
  test("is the longest run of kept days", () => {
    const sessions = [1, 2, 3, 4, 10, 11].map((day) => endingOn(day));
    const best = bestStreak(sessions, at(27, 13));
    expect(best.days).toBe(4);
    expect(sameDay(best.endedOn, 4)).toBe(true);
    expect(best.current).toBe(false);
  });

  test("of two equally long ones it is the later", () => {
    const sessions = [1, 2, 3, 10, 11, 12].map((day) => endingOn(day));
    const best = bestStreak(sessions, at(27, 13));
    expect(best.days).toBe(3);
    expect(sameDay(best.endedOn, 12)).toBe(true);
  });

  test("says so when it is the one still going", () => {
    const sessions = [1, 2, 25, 26, 27].map((day) => endingOn(day));
    const best = bestStreak(sessions, at(27, 13));
    expect(best.days).toBe(3);
    expect(best.current).toBe(true);
  });

  test("is not the current one once a day has been missed", () => {
    const sessions = [23, 24, 25].map((day) => endingOn(day));
    const best = bestStreak(sessions, at(27, 13));
    expect(best.days).toBe(3);
    expect(best.current).toBe(false);
  });

  test("a shorter streak that is going does not replace it", () => {
    const sessions = [1, 2, 3, 26, 27].map((day) => endingOn(day));
    const best = bestStreak(sessions, at(27, 13));
    expect(best.days).toBe(3);
    expect(sameDay(best.endedOn, 3)).toBe(true);
    expect(best.current).toBe(false);
    expect(currentStreak(sessions, at(27, 13)).days).toBe(2);
  });

  test("runs across the end of a month", () => {
    // 29 and 30 November, then 1 and 2 December.
    const sessions = [-1, 0, 1, 2].map((day) => endingOn(day));
    expect(bestStreak(sessions, at(27, 13)).days).toBe(4);
  });

  test("there is none without a reached goal", () => {
    expect(bestStreak([endingOn(20, 5)], at(27, 13))).toEqual({
      days: 0,
      endedOn: null,
      current: false,
    });
  });
});

describe("the last 30 days", () => {
  const now = at(27, 13);

  test("counts the fasts that ended in them and how many reached their goal", () => {
    const sessions = [
      endingOn(27, 16),
      endingOn(26, 18),
      endingOn(25, 14),
      // Too long ago: 26 November.
      endingOn(-4, 20),
      fast(at(27, 12, 45), null),
    ];
    const summary = recentSummary(sessions, now);
    expect(summary.fasts).toBe(3);
    expect(summary.reached).toBe(2);
    expect(summary.averageMs).toBe(16 * HOUR_MS);
  });

  test("a fast that ended exactly 30 days ago is out, a minute later is in", () => {
    const edge = new Date(now.getTime() - 30 * 24 * HOUR_MS);
    const out = fast(new Date(edge.getTime() - 16 * HOUR_MS), edge);
    const justIn = new Date(edge.getTime() + 60_000);
    const inside = fast(new Date(justIn.getTime() - 16 * HOUR_MS), justIn);
    expect(recentSummary([out], now).fasts).toBe(0);
    expect(recentSummary([inside], now).fasts).toBe(1);
  });

  test("a fast with no length counts as one that fell short", () => {
    const sessions = [
      endingOn(27, 16),
      // Started and broken at once, and one whose end is before its start.
      fast(at(26, 9), at(26, 9)),
      fast(at(25, 9), at(25, 8)),
    ];
    const summary = recentSummary(sessions, now);
    expect(summary.fasts).toBe(3);
    expect(summary.reached).toBe(1);
    expect(summary.averageMs).toBe((16 * HOUR_MS) / 3);
  });

  test("has no average without fasts", () => {
    expect(recentSummary([], now)).toEqual({
      fasts: 0,
      reached: 0,
      averageMs: null,
    });
  });
});

describe("the longest fast", () => {
  test("is the longest finished one", () => {
    const longest = longestFast([
      endingOn(8, 22),
      endingOn(20, 18),
      fast(at(1, 8), null),
    ]);
    expect(longest?.ms).toBe(22 * HOUR_MS);
    expect(sameDay(longest?.endedAt ?? null, 8)).toBe(true);
  });

  test("of two equally long ones it is the later", () => {
    const longest = longestFast([endingOn(8, 20), endingOn(20, 20), endingOn(12, 20)]);
    expect(sameDay(longest?.endedAt ?? null, 20)).toBe(true);
  });

  test("there is none before a fast has finished", () => {
    expect(longestFast([])).toBeNull();
    expect(longestFast([fast(at(27, 8), null)])).toBeNull();
  });
});

describe("the last seven days", () => {
  const now = at(27, 13);

  test("has one entry a day, today last", () => {
    const days = lastDays([], now);
    expect(days.map((entry) => entry.day.getDate())).toEqual([
      21, 22, 23, 24, 25, 26, 27,
    ]);
    expect(days.every((entry) => entry.kind === "none" && entry.ms === 0)).toBe(
      true,
    );
    expect(days.every((entry) => entry.day.getHours() === 0)).toBe(true);
  });

  test("shows each day's fast under the day it ended on", () => {
    const days = lastDays(
      [endingOn(26, 16.5), endingOn(24, 13), endingOn(20, 18)],
      now,
    );
    expect(days.map((entry) => entry.kind)).toEqual([
      "none",
      "none",
      "none",
      "finished",
      "none",
      "finished",
      "none",
    ]);
    expect(days[5]).toMatchObject({
      ms: 16.5 * HOUR_MS,
      goalHours: 16,
      reached: true,
    });
    expect(days[3]).toMatchObject({ ms: 13 * HOUR_MS, reached: false });
  });

  test("shows the longest when several ended on one day", () => {
    const days = lastDays(
      [fast(at(26, 14), at(26, 16)), endingOn(26, 17), fast(at(26, 18), at(26, 19))],
      now,
    );
    expect(days[5]).toMatchObject({ kind: "finished", ms: 17 * HOUR_MS });
  });

  test("shows the running fast for today while nothing has ended today", () => {
    const days = lastDays([endingOn(26), fast(at(26, 20), null)], now);
    expect(days[6]).toMatchObject({
      kind: "running",
      ms: 17 * HOUR_MS,
      goalHours: 16,
      reached: true,
    });
  });

  test("a fast that ended today comes before one that has just started", () => {
    const days = lastDays([endingOn(27, 16.5), fast(at(27, 12, 45), null)], now);
    expect(days[6]).toMatchObject({ kind: "finished", ms: 16.5 * HOUR_MS });
  });

  test("can cover a different number of days", () => {
    expect(lastDays([], now, 3).map((entry) => entry.day.getDate())).toEqual([
      25, 26, 27,
    ]);
  });
});
