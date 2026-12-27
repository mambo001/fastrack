import { describe, expect, test } from "bun:test";

import {
  formatAgo,
  formatDate,
  formatDay,
  formatMoment,
  formatMonth,
  formatSpan,
  formatTime,
  formatWeekday,
  fromInputValue,
  toInputValue,
} from "./format";
import { HOUR_MS } from "./time";

const MINUTE = 60_000;
const invalid = new Date(Number.NaN);

describe("a length of time", () => {
  test("reads as hours and minutes", () => {
    expect(formatSpan(16 * HOUR_MS + 32 * MINUTE)).toBe("16h 32m");
    expect(formatSpan(HOUR_MS + 5 * MINUTE)).toBe("1h 05m");
    expect(formatSpan(72 * HOUR_MS)).toBe("72h 00m");
  });

  test("leaves the hours out under an hour", () => {
    expect(formatSpan(42 * MINUTE)).toBe("42m");
    expect(formatSpan(0)).toBe("0m");
  });

  test("drops seconds by default", () => {
    expect(formatSpan(11 * HOUR_MS + 12 * MINUTE + 45_000)).toBe("11h 12m");
    expect(formatSpan(59_999)).toBe("0m");
  });

  test("counts a started minute when rounding up", () => {
    expect(formatSpan(4 * HOUR_MS + 47 * MINUTE + 15_000, "up")).toBe("4h 48m");
    expect(formatSpan(1, "up")).toBe("1m");
    expect(formatSpan(59 * MINUTE + 1, "up")).toBe("1h 00m");
  });

  test("an exact minute is the same either way", () => {
    expect(formatSpan(5 * MINUTE, "up")).toBe("5m");
    expect(formatSpan(5 * MINUTE, "down")).toBe("5m");
  });

  test("time passed and time left add up to the goal", () => {
    const goal = 16 * HOUR_MS;
    const passed = 11 * HOUR_MS + 12 * MINUTE + 45_000;
    expect(formatSpan(passed)).toBe("11h 12m");
    expect(formatSpan(goal - passed, "up")).toBe("4h 48m");
  });

  test("a negative or unreadable length reads as none", () => {
    expect(formatSpan(-5 * MINUTE)).toBe("0m");
    expect(formatSpan(Number.NaN)).toBe("0m");
    expect(formatSpan(Number.NaN, "up")).toBe("0m");
  });
});

describe("how long ago", () => {
  test("under a minute is just now", () => {
    expect(formatAgo(0)).toBe("just now");
    expect(formatAgo(59_999)).toBe("just now");
    expect(formatAgo(-MINUTE)).toBe("just now");
    expect(formatAgo(Number.NaN)).toBe("just now");
  });

  test("up to two days counts hours and minutes", () => {
    expect(formatAgo(14 * MINUTE)).toBe("14m ago");
    expect(formatAgo(2 * HOUR_MS + 14 * MINUTE)).toBe("2h 14m ago");
    expect(formatAgo(47 * HOUR_MS + 59 * MINUTE)).toBe("47h 59m ago");
  });

  test("from two days on counts whole days", () => {
    expect(formatAgo(48 * HOUR_MS)).toBe("2 days ago");
    expect(formatAgo(9 * 24 * HOUR_MS + 5 * HOUR_MS)).toBe("9 days ago");
  });
});

// Dates are built from local parts, so these hold in any time zone.
describe("dates and times", () => {
  const saturdayEvening = new Date(2026, 11, 26, 20, 10);
  const sundayNoon = new Date(2026, 11, 27, 12, 10);

  test("a time of day", () => {
    expect(formatTime(saturdayEvening)).toBe("8:10 PM");
    expect(formatTime(new Date(2026, 11, 27, 0, 5))).toBe("12:05 AM");
  });

  test("a moment within a week names the weekday", () => {
    expect(formatMoment(saturdayEvening, sundayNoon)).toBe("Sat 8:10 PM");
    expect(formatMoment(sundayNoon, sundayNoon)).toBe("Sun 12:10 PM");
    // Three days ahead, as for a 72 hour goal.
    expect(formatMoment(new Date(2026, 11, 30, 15, 29), sundayNoon)).toBe(
      "Wed 3:29 PM",
    );
    expect(formatMoment(new Date(2026, 11, 21, 9, 0), sundayNoon)).toBe(
      "Mon 9:00 AM",
    );
  });

  test("a moment a week or more away gives the date instead", () => {
    expect(formatMoment(new Date(2026, 11, 20, 9, 0), sundayNoon)).toBe(
      "20 Dec, 9:00 AM",
    );
    expect(formatMoment(new Date(2027, 0, 3, 12, 10), sundayNoon)).toBe(
      "3 Jan, 12:10 PM",
    );
  });

  test("days and months", () => {
    expect(formatDay(saturdayEvening)).toBe("Sat 26 Dec");
    expect(formatDate(new Date(2026, 11, 8, 9, 0))).toBe("8 Dec 2026");
    expect(formatMonth(saturdayEvening)).toBe("December 2026");
  });

  test("a date that cannot be read says so instead of throwing", () => {
    for (const formatted of [
      formatTime(invalid),
      formatMoment(invalid, sundayNoon),
      formatDay(invalid),
      formatDate(invalid),
      formatMonth(invalid),
    ]) {
      expect(formatted).toBe("unknown time");
    }
  });
});

describe("the day of the week", () => {
  test("is three letters", () => {
    expect(formatWeekday(new Date(2026, 11, 26, 20, 10))).toBe("Sat");
    expect(formatWeekday(new Date(2026, 11, 27))).toBe("Sun");
    expect(formatWeekday(invalid)).toBe("unknown time");
  });
});

describe("the value of a date and time field", () => {
  test("is the local date and time to the minute", () => {
    expect(toInputValue(new Date(2026, 11, 26, 20, 10, 45))).toBe(
      "2026-12-26T20:10",
    );
    expect(toInputValue(new Date(2026, 0, 5, 7, 3))).toBe("2026-01-05T07:03");
  });

  test("reads back as the same local minute", () => {
    expect(fromInputValue("2026-12-26T20:10")).toEqual(
      new Date(2026, 11, 26, 20, 10),
    );
    const date = new Date(2026, 2, 9, 6, 30);
    expect(fromInputValue(toInputValue(date))).toEqual(date);
  });

  test("is read as local time, with or without seconds", () => {
    const date = fromInputValue("2026-06-30T23:59");
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2026, 5, 30,
    ]);
    expect([date.getHours(), date.getMinutes(), date.getSeconds()]).toEqual([
      23, 59, 0,
    ]);
    expect(fromInputValue("2026-06-30T23:59:41")).toEqual(
      new Date(2026, 5, 30, 23, 59, 41),
    );
  });

  test("an empty field is an invalid date, and an invalid date an empty field", () => {
    expect(Number.isNaN(fromInputValue("").getTime())).toBe(true);
    expect(Number.isNaN(fromInputValue("27/12/2026 02:10").getTime())).toBe(
      true,
    );
    expect(toInputValue(invalid)).toBe("");
  });
});
