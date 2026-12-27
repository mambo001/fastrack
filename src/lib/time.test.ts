import { expect, test } from "bun:test";

import { formatDuration, HOUR_MS } from "./time";

test("formats hours, minutes and seconds with leading zeros", () => {
  expect(formatDuration(0)).toBe("00:00:00");
  expect(formatDuration(1000)).toBe("00:00:01");
  expect(formatDuration(61_000)).toBe("00:01:01");
  expect(formatDuration(16 * HOUR_MS)).toBe("16:00:00");
});

test("drops fractions of a second instead of rounding up", () => {
  expect(formatDuration(999)).toBe("00:00:00");
  expect(formatDuration(16 * HOUR_MS - 1)).toBe("15:59:59");
});

test("keeps counting hours past two digits", () => {
  expect(formatDuration(123 * HOUR_MS + 4_000)).toBe("123:00:04");
});

test("treats a negative length as zero", () => {
  expect(formatDuration(-5_000)).toBe("00:00:00");
});
