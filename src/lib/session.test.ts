import { describe, expect, test } from "bun:test";

import { goalTime, validateTimes } from "./session";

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
