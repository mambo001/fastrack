import { formatDay, formatSpan } from "./format";
import type { DayOfFasting } from "./stats";
import { HOUR_MS } from "./time";

/**
 * Where the hours axis of the chart ends: at a whole number of days, so that
 * the lines across it fall on round hours, and never below one day.
 */
export function axisTop(hours: readonly number[]): number {
  const most = Math.max(0, ...hours.filter((value) => Number.isFinite(value)));
  return Math.max(24, Math.ceil(most / 24) * 24);
}

/** The hours that get a line and a label: four, evenly spaced from zero. */
export function axisTicks(top: number): number[] {
  return [0, top / 3, (top * 2) / 3, top];
}

export interface DayInWords {
  /** The figure the sentence opens with, or null on a day without a fast. */
  figure: string | null;
  /** The rest of the sentence. */
  rest: string;
}

/** One day of the chart as a sentence: "16h 32m on Sat 26 Dec, goal reached". */
export function describeDay(day: DayOfFasting, isToday: boolean): DayInWords {
  if (day.kind === "none") {
    return {
      figure: null,
      rest: isToday
        ? "No fast today so far"
        : `No fast ended on ${formatDay(day.day)}`,
    };
  }

  const figure = formatSpan(day.ms);
  const goalMs = (day.goalHours ?? 0) * HOUR_MS;
  if (day.kind === "running") {
    return {
      figure,
      rest: day.reached
        ? " so far today, goal reached"
        : ` so far today, ${formatSpan(goalMs - day.ms, "up")} to go`,
    };
  }
  return {
    figure,
    rest: day.reached
      ? ` on ${formatDay(day.day)}, goal reached`
      : ` of ${day.goalHours}h on ${formatDay(day.day)}`,
  };
}
