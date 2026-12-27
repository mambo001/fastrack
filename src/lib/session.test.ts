import { describe, expect, test } from "bun:test";

import {
  durationMs,
  findTimeProblem,
  goalTime,
  reachedGoal,
  validateTimes,
} from "./session";

const now = new Date("2026-03-12T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

test("the goal is the start plus the goal hours", () => {
  expect(
    goalTime({ startedAt: new Date("2026-03-12T20:00:00Z"), goalHours: 16 }),
  ).toEqual(new Date("2026-03-13T12:00:00Z"));
});

describe("validating a fast's times", () => {
  test("accepts a running fast that started in the past", () => {
    expect(validateTimes({ startedAt: hoursAgo(3), endedAt: null }, now)).toBeNull();
  });

  test("accepts a finished fast whose end is after its start", () => {
    expect(
      validateTimes({ startedAt: hoursAgo(20), endedAt: hoursAgo(2) }, now),
    ).toBeNull();
  });

  test("accepts times that are exactly now", () => {
    expect(validateTimes({ startedAt: hoursAgo(1), endedAt: now }, now)).toBeNull();
    expect(validateTimes({ startedAt: now, endedAt: null }, now)).toBeNull();
  });

  test("refuses a start in the future", () => {
    expect(validateTimes({ startedAt: hoursAgo(-1), endedAt: null }, now)).toBe(
      "The start time cannot be in the future.",
    );
  });

  test("refuses an end in the future", () => {
    expect(
      validateTimes({ startedAt: hoursAgo(2), endedAt: hoursAgo(-1) }, now),
    ).toBe("The end time cannot be in the future.");
  });

  test("refuses an end that is not after the start", () => {
    const message = "The end time must be after the start time.";
    expect(
      validateTimes({ startedAt: hoursAgo(2), endedAt: hoursAgo(3) }, now),
    ).toBe(message);
    expect(
      validateTimes({ startedAt: hoursAgo(2), endedAt: hoursAgo(2) }, now),
    ).toBe(message);
  });

  test("refuses a field that was left empty", () => {
    const empty = new Date(Number.NaN);
    expect(validateTimes({ startedAt: empty, endedAt: null }, now)).toBe(
      "Enter a start time.",
    );
    expect(validateTimes({ startedAt: hoursAgo(2), endedAt: empty }, now)).toBe(
      "Enter an end time.",
    );
  });
});

describe("which field a problem is about", () => {
  test("a bad start is about the start", () => {
    expect(
      findTimeProblem({ startedAt: hoursAgo(-1), endedAt: null }, now)?.field,
    ).toBe("startedAt");
    expect(
      findTimeProblem(
        { startedAt: new Date(Number.NaN), endedAt: hoursAgo(1) },
        now,
      )?.field,
    ).toBe("startedAt");
  });

  test("an end before the start is about the end", () => {
    expect(
      findTimeProblem({ startedAt: hoursAgo(2), endedAt: hoursAgo(3) }, now),
    ).toEqual({
      field: "endedAt",
      message: "The end time must be after the start time.",
    });
  });

  test("times that are fine have no problem", () => {
    expect(
      findTimeProblem({ startedAt: hoursAgo(20), endedAt: hoursAgo(2) }, now),
    ).toBeNull();
  });
});

describe("how long a fast lasted", () => {
  test("a finished fast lasted from its start to its end", () => {
    expect(
      durationMs({ startedAt: hoursAgo(20), endedAt: hoursAgo(3) }, now),
    ).toBe(17 * 3_600_000);
  });

  test("a running fast has lasted until now", () => {
    expect(durationMs({ startedAt: hoursAgo(5), endedAt: null }, now)).toBe(
      5 * 3_600_000,
    );
  });

  test("an end that is not after the start counts as no time", () => {
    expect(
      durationMs({ startedAt: hoursAgo(2), endedAt: hoursAgo(3) }, now),
    ).toBe(0);
    expect(
      durationMs({ startedAt: hoursAgo(2), endedAt: hoursAgo(2) }, now),
    ).toBe(0);
  });

  test("a time that cannot be read counts as no time", () => {
    expect(
      durationMs({ startedAt: new Date(Number.NaN), endedAt: now }, now),
    ).toBe(0);
  });
});

describe("reaching the goal", () => {
  test("a fast as long as its goal has reached it", () => {
    expect(
      reachedGoal(
        { startedAt: hoursAgo(20), endedAt: hoursAgo(4), goalHours: 16 },
        now,
      ),
    ).toBe(true);
  });

  test("a second short of the goal has not", () => {
    expect(
      reachedGoal(
        {
          startedAt: hoursAgo(20),
          endedAt: new Date(hoursAgo(4).getTime() - 1000),
          goalHours: 16,
        },
        now,
      ),
    ).toBe(false);
  });

  test("a running fast reaches it as time passes", () => {
    const fast = { startedAt: hoursAgo(15), endedAt: null, goalHours: 16 };
    expect(reachedGoal(fast, now)).toBe(false);
    expect(reachedGoal(fast, new Date(now.getTime() + 3_600_000))).toBe(true);
  });
});
