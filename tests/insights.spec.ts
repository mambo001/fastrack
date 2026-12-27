import { expect, test, type Page } from "@playwright/test";

import { installClock } from "./support/clock";
import { openAppWith, type SeedSession } from "./support/db";
import { openTab } from "./support/nav";

// Streaks and the chart go by the calendar, so the day and zone are fixed.
test.use({ timezoneId: "Europe/Berlin" });

// A Sunday, early afternoon.
const NOW = new Date("2026-12-27T13:22:45+01:00");
const MINUTE = 60_000;

/** A fast that ended at half past noon on the given day. */
function fastEnding(day: string, hours: number, minutes: number, goalHours = 16) {
  const endedAt = new Date(`${day}T12:30:00+01:00`);
  return {
    goalHours,
    startedAt: new Date(endedAt.getTime() - (hours * 60 + minutes) * MINUTE),
    endedAt,
  } satisfies SeedSession;
}

const RUNNING: SeedSession = {
  goalHours: 16,
  startedAt: new Date("2026-12-27T02:10:00+01:00"),
  endedAt: null,
};
// Monday to Saturday of the week on the chart.
const WEEK = [
  fastEnding("2026-12-21", 13, 5),
  fastEnding("2026-12-22", 18, 20, 18),
  fastEnding("2026-12-23", 16, 5),
  fastEnding("2026-12-24", 17, 10),
  fastEnding("2026-12-25", 16, 24),
  fastEnding("2026-12-26", 16, 32),
];
const EARLIER = [
  fastEnding("2026-12-20", 20, 2, 20),
  fastEnding("2026-12-19", 16, 15),
  // The longest of all, and inside the last 30 days.
  fastEnding("2026-12-08", 22, 10, 20),
  // Six days in a row, longer ago than that.
  ...["10", "11", "12", "13", "14", "15"].map((day) =>
    fastEnding(`2026-11-${day}`, 16, 30),
  ),
];

async function openInsightsWith(page: Page, fasts: SeedSession[]) {
  await installClock(page, NOW);
  await openAppWith(page, fasts);
  await openTab(page, "Insights");
  await expect(
    page.getByRole("heading", { level: 1, name: "Insights" }),
  ).toBeVisible();
}

const chart = (page: Page) =>
  page.getByRole("group", { name: "Hours fasted, day by day" });
const dayButtons = (page: Page) => chart(page).getByRole("button");
/** The sentence under the chart. */
const caption = (page: Page) =>
  page.getByRole("region", { name: "Last 7 days" }).locator("p");
/** The height of every bar on the chart in pixels, left to right. */
const barHeights = (page: Page) =>
  page
    .getByRole("region", { name: "Last 7 days" })
    .locator('svg > path[paint-order="stroke"]')
    .evaluateAll((bars) =>
      bars.map((bar) => (bar as SVGGraphicsElement).getBBox().height),
    );

async function expectDays(page: Page, names: readonly string[]) {
  await expect(dayButtons(page)).toHaveCount(names.length);
  for (let index = 0; index < names.length; index++) {
    await expect(dayButtons(page).nth(index)).toHaveAccessibleName(
      names[index] ?? "",
    );
  }
}

test("adds the stored fasts up", async ({ page }) => {
  await openInsightsWith(page, [...EARLIER, ...WEEK, RUNNING]);

  const streak = page
    .getByRole("main")
    .locator("div")
    .filter({ has: page.getByRole("heading", { name: "Current streak" }) })
    .last();
  // Tuesday to Saturday. Monday fell short, and today is not over.
  await expect(streak).toContainText("5days");
  await expect(streak).toContainText(
    "Goal reached every day since Tue 22 Dec",
  );

  await expect(page.getByRole("term")).toHaveText([
    "Average fast",
    "Goal reached",
    "Longest fast",
    "Best streak",
  ]);
  await expect(page.getByRole("definition")).toHaveText([
    // Nine fasts ended in the last 30 days, 156h 03m between them.
    "17h 20m",
    "Last 30 days",
    "8 of 9",
    "Last 30 days",
    "22h 10m",
    "8 Dec 2026",
    "6 days",
    "Ended 15 Nov 2026",
  ]);
});

test("the chart says each day in words", async ({ page }) => {
  await openInsightsWith(page, [...EARLIER, ...WEEK, RUNNING]);

  await expectDays(page, [
    "13h 05m of 16h on Mon 21 Dec",
    "18h 20m on Tue 22 Dec, goal reached",
    "16h 05m on Wed 23 Dec, goal reached",
    "17h 10m on Thu 24 Dec, goal reached",
    "16h 24m on Fri 25 Dec, goal reached",
    "16h 32m on Sat 26 Dec, goal reached",
    "11h 12m so far today, 4h 48m to go",
  ]);
  // Until a day is picked, the latest one is spelled out.
  await expect(caption(page)).toHaveText("11h 12m so far today, 4h 48m to go");
  await expect(dayButtons(page).last()).toHaveAttribute("aria-pressed", "true");

  await dayButtons(page).first().click();

  await expect(caption(page)).toHaveText("13h 05m of 16h on Mon 21 Dec");
  await expect(dayButtons(page).first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(chart(page).locator('[aria-pressed="true"]')).toHaveCount(1);
  // One goal for the whole week would have been named in the key.
  await expect(page.getByText("Goal 16h")).toHaveCount(0);
});

test("every bar is as tall as its hours on the scale", async ({ page }) => {
  await openInsightsWith(page, [...WEEK, RUNNING]);
  await expect(dayButtons(page)).toHaveCount(7);

  // The plot is 144 pixels for 24 hours.
  const hours = [
    ...WEEK.map(
      (fast) => (fast.endedAt.getTime() - fast.startedAt.getTime()) / 3_600_000,
    ),
    (NOW.getTime() - RUNNING.startedAt.getTime()) / 3_600_000,
  ];
  const heights = await barHeights(page);
  expect(heights).toHaveLength(7);
  heights.forEach((height, index) => {
    expect(Math.abs(height - (hours[index]! / 24) * 144)).toBeLessThan(0.75);
  });
});

test("a fast of more than a day stretches the scale for all", async ({
  page,
}) => {
  await openInsightsWith(page, [
    fastEnding("2026-12-24", 16, 0),
    fastEnding("2026-12-26", 40, 0, 36),
  ]);
  await expectDays(page, [
    "No fast ended on Mon 21 Dec",
    "No fast ended on Tue 22 Dec",
    "No fast ended on Wed 23 Dec",
    "16h 00m on Thu 24 Dec, goal reached",
    "No fast ended on Fri 25 Dec",
    "40h 00m on Sat 26 Dec, goal reached",
    "No fast today so far",
  ]);

  // Two days from top to bottom now, so 16 hours is a third of the plot.
  const heights = await barHeights(page);
  expect(heights).toHaveLength(2);
  expect(Math.abs(heights[0]! - 48)).toBeLessThan(0.75);
  expect(Math.abs(heights[1]! - 120)).toBeLessThan(0.75);
  // With nothing today, the latest day with a fast is the one spelled out.
  await expect(caption(page)).toHaveText("40h 00m on Sat 26 Dec, goal reached");
});

test("keeps up with a running fast", async ({ page }) => {
  await openInsightsWith(page, [...WEEK, RUNNING]);
  await expect(caption(page)).toHaveText("11h 12m so far today, 4h 48m to go");

  await page.clock.fastForward("05:00:00");

  await expect(caption(page)).toHaveText("16h 12m so far today, goal reached");
  await expect(dayButtons(page).last()).toHaveAccessibleName(
    "16h 12m so far today, goal reached",
  );
});

test("with nothing stored it says so in words", async ({ page }) => {
  await openInsightsWith(page, []);

  await expect(page.getByText("A day with the goal reached starts one.")).toBeVisible();
  await expect(page.getByRole("definition")).toHaveText([
    "None yet",
    "Last 30 days",
    "None yet",
    "Last 30 days",
    "None yet",
    "Of all time",
    "None yet",
    "Of all time",
  ]);
  await expect(caption(page)).toHaveText("No fast today so far");
  expect(await barHeights(page)).toEqual([]);
  // The goal that the next fast would have.
  await expect(page.getByText("Goal 16h")).toBeVisible();
});

test("a streak that is still the best one says so", async ({ page }) => {
  await openInsightsWith(page, [...WEEK, RUNNING]);

  await expect(page.getByRole("definition").nth(6)).toHaveText("5 days");
  await expect(page.getByRole("definition").nth(7)).toHaveText("Still going");
});

for (const size of [
  { width: 360, height: 640 },
  { width: 320, height: 568 },
]) {
  test.describe(`on a ${size.width} by ${size.height} screen`, () => {
    test.use({ viewport: size });

    test("nothing is wider than the screen", async ({ page }) => {
      await openInsightsWith(page, [...EARLIER, ...WEEK, RUNNING]);
      await expect(dayButtons(page)).toHaveCount(7);

      const sideways = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(sideways).toBe(0);

      // Each day is a column of its own, wide enough for a finger.
      const columns = await dayButtons(page).evaluateAll((buttons) =>
        buttons.map((button) => {
          const box = button.getBoundingClientRect();
          return { left: box.left, right: box.right, height: box.height };
        }),
      );
      columns.forEach((column, index) => {
        expect(column.right - column.left).toBeGreaterThanOrEqual(28);
        expect(column.height).toBeGreaterThanOrEqual(144);
        if (index > 0) {
          expect(column.left).toBeGreaterThanOrEqual(columns[index - 1]!.right - 0.5);
        }
      });
      // No figure is cut off inside its tile.
      for (const figure of await page.getByRole("definition").all()) {
        const spill = await figure.evaluate(
          (element) => element.scrollWidth - element.clientWidth,
        );
        expect(spill).toBe(0);
      }
      // All four tabs are on screen.
      for (const tab of ["Today", "History", "Insights", "Settings"]) {
        await expect(
          page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: tab }),
        ).toBeInViewport({ ratio: 1 });
      }
    });
  });
}
