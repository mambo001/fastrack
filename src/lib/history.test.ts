import { describe, expect, test } from "bun:test";

import type { Session } from "../types";
import { byMonth } from "./history";

const now = new Date(2026, 11, 27, 13, 22);

let nextId = 1;
const fast = (startedAt: Date, endedAt: Date | null): Session => ({
  id: nextId++,
  goalHours: 16,
  startedAt,
  endedAt,
});

/** The ids of each month's fasts, keyed by "year-month". */
const shape = (sessions: Session[]) =>
  byMonth(sessions, now).map(
    ({ month, fasts }) =>
      [
        `${month.getFullYear()}-${month.getMonth() + 1}`,
        fasts.map((one) => one.id),
      ] as const,
  );

describe("the fasts by month", () => {
  test("nothing gives no months", () => {
    expect(byMonth([], now)).toEqual([]);
  });

  test("are newest first, whatever order they come in", () => {
    const older = fast(new Date(2026, 11, 20, 20), new Date(2026, 11, 21, 12));
    const newer = fast(new Date(2026, 11, 25, 20), new Date(2026, 11, 26, 12));
    const oldest = fast(new Date(2026, 11, 1, 20), new Date(2026, 11, 2, 12));

    expect(shape([older, newer, oldest])).toEqual([
      ["2026-12", [newer.id, older.id, oldest.id]],
    ]);
  });

  test("each month starts on its first day at midnight", () => {
    const one = fast(new Date(2026, 10, 14, 20), new Date(2026, 10, 15, 12));
    expect(byMonth([one], now)[0]?.month).toEqual(new Date(2026, 10, 1));
  });

  test("a fast belongs to the month it ended in", () => {
    const overNewYear = fast(
      new Date(2025, 11, 31, 20),
      new Date(2026, 0, 1, 12),
    );
    const overMonthEnd = fast(
      new Date(2026, 10, 30, 19),
      new Date(2026, 11, 1, 11),
    );
    const lastMinute = fast(
      new Date(2026, 10, 30, 6),
      new Date(2026, 10, 30, 23, 59, 59),
    );

    expect(shape([overNewYear, overMonthEnd, lastMinute])).toEqual([
      ["2026-12", [overMonthEnd.id]],
      ["2026-11", [lastMinute.id]],
      ["2026-1", [overNewYear.id]],
    ]);
  });

  test("months without a fast are left out", () => {
    const december = fast(new Date(2026, 11, 3, 20), new Date(2026, 11, 4, 12));
    const august = fast(new Date(2026, 7, 3, 20), new Date(2026, 7, 4, 12));

    expect(shape([august, december])).toEqual([
      ["2026-12", [december.id]],
      ["2026-8", [august.id]],
    ]);
  });

  test("the running fast leads the current month, however long ago it started", () => {
    const finished = fast(new Date(2026, 11, 26, 20), new Date(2026, 11, 27, 12));
    const running = fast(new Date(2026, 10, 29, 8), null);

    expect(shape([finished, running])).toEqual([
      ["2026-12", [running.id, finished.id]],
    ]);
  });

  test("the running fast comes before one that ended this very moment", () => {
    const endedNow = fast(new Date(2026, 11, 26, 20), new Date(now));
    const running = fast(new Date(2026, 11, 27, 13), null);

    expect(shape([endedNow, running])).toEqual([
      ["2026-12", [running.id, endedNow.id]],
    ]);
  });

  test("fasts that ended together keep a steady order", () => {
    const end = new Date(2026, 11, 20, 12);
    const longer = fast(new Date(2026, 11, 19, 18), end);
    const shorter = fast(new Date(2026, 11, 19, 20), end);
    const twin = fast(new Date(2026, 11, 19, 20), end);

    expect(shape([longer, twin, shorter])).toEqual([
      ["2026-12", [twin.id, shorter.id, longer.id]],
    ]);
  });

  test("a month is never listed twice, even with an end in the future", () => {
    const future = fast(new Date(2026, 11, 30, 20), new Date(2027, 0, 1, 12));
    const running = fast(new Date(2026, 11, 27, 2), null);
    const past = fast(new Date(2026, 11, 20, 20), new Date(2026, 11, 21, 12));

    expect(shape([past, running, future])).toEqual([
      ["2027-1", [future.id]],
      ["2026-12", [running.id, past.id]],
    ]);
  });

  test("the list it was given is left as it was", () => {
    const older = fast(new Date(2026, 11, 20, 20), new Date(2026, 11, 21, 12));
    const newer = fast(new Date(2026, 11, 25, 20), new Date(2026, 11, 26, 12));
    const given = [older, newer];

    byMonth(given, now);

    expect(given).toEqual([older, newer]);
  });
});
