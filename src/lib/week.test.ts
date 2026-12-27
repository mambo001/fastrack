import { describe, expect, test } from "bun:test";

import type { DayOfFasting } from "./stats";
import { HOUR_MS } from "./time";
import { axisTicks, axisTop, describeDay } from "./week";

const MINUTE = 60_000;

describe("the top of the hours axis", () => {
  test("is one day when nothing is longer", () => {
    expect(axisTop([])).toBe(24);
    expect(axisTop([0, 13.1, 16.5])).toBe(24);
    expect(axisTop([24])).toBe(24);
  });

  test("grows by whole days", () => {
    expect(axisTop([24.01])).toBe(48);
    expect(axisTop([16, 36])).toBe(48);
    expect(axisTop([72])).toBe(72);
    expect(axisTop([100])).toBe(120);
  });

  test("is not thrown by a figure that is no figure", () => {
    expect(axisTop([Number.NaN, 18])).toBe(24);
    expect(axisTop([Number.POSITIVE_INFINITY, 30])).toBe(48);
    expect(axisTop([-5])).toBe(24);
  });
});

describe("the hours that get a line", () => {
  test("are four, on round hours", () => {
    expect(axisTicks(24)).toEqual([0, 8, 16, 24]);
    expect(axisTicks(48)).toEqual([0, 16, 32, 48]);
    expect(axisTicks(72)).toEqual([0, 24, 48, 72]);
  });
});

describe("a day of the chart in words", () => {
  const saturday = new Date(2026, 11, 26);
  const day = (given: Partial<DayOfFasting>): DayOfFasting => ({
    day: saturday,
    kind: "finished",
    ms: 0,
    goalHours: 16,
    reached: false,
    ...given,
  });

  test("a fast that reached its goal", () => {
    expect(
      describeDay(day({ ms: 16 * HOUR_MS + 32 * MINUTE, reached: true }), false),
    ).toEqual({ figure: "16h 32m", rest: " on Sat 26 Dec, goal reached" });
  });

  test("a fast that fell short names the goal it had", () => {
    expect(
      describeDay(day({ ms: 13 * HOUR_MS + 5 * MINUTE, goalHours: 18 }), false),
    ).toEqual({ figure: "13h 05m", rest: " of 18h on Sat 26 Dec" });
  });

  test("a fast that ended today is told like any other", () => {
    expect(
      describeDay(day({ ms: 17 * HOUR_MS, reached: true }), true),
    ).toEqual({ figure: "17h 00m", rest: " on Sat 26 Dec, goal reached" });
  });

  test("a running fast says how long is left, and the two add up", () => {
    const words = describeDay(
      day({ kind: "running", ms: 11 * HOUR_MS + 12 * MINUTE + 45_000 }),
      true,
    );
    expect(words).toEqual({
      figure: "11h 12m",
      rest: " so far today, 4h 48m to go",
    });
  });

  test("a running fast past its goal", () => {
    expect(
      describeDay(
        day({ kind: "running", ms: 17 * HOUR_MS + 12 * MINUTE, reached: true }),
        true,
      ),
    ).toEqual({ figure: "17h 12m", rest: " so far today, goal reached" });
  });

  test("a day without a fast", () => {
    const none = day({ kind: "none", goalHours: null });
    expect(describeDay(none, false)).toEqual({
      figure: null,
      rest: "No fast ended on Sat 26 Dec",
    });
    expect(describeDay(none, true)).toEqual({
      figure: null,
      rest: "No fast today so far",
    });
  });
});
