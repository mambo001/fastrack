import { expect, test, type Page } from "@playwright/test";

import { installClock } from "./support/clock";
import { readSessions } from "./support/db";
import { editSheet, expectRows, historyRows } from "./support/history";
import { openTab } from "./support/nav";

test.use({ timezoneId: "Europe/Berlin" });

// A Sunday, early in a minute, so that the minute lasts the whole test.
const NOW = new Date("2026-12-27T13:22:03+01:00");

const toast = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });

// One fast from the first tap to the last, through every screen, the way it
// goes on a phone: started late, corrected, ended, looked at, deleted by
// mistake and brought back.
test("a fast from start to finish", async ({ page }) => {
  await installClock(page, NOW);
  await page.goto("./");
  await expect(page.getByText("Not fasting")).toBeVisible();

  // An 18 hour fast.
  await page.getByRole("button", { name: "Goal: 16 hours" }).click();
  await page.getByRole("radio", { name: /^18 hours/ }).click();
  await page.getByRole("button", { name: "Start fast" }).click();
  await expect(page.getByText("Fasting for")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Goal: 18 hours, Mon 7:22 AM" }),
  ).toBeVisible();

  // It really began yesterday evening.
  await page.getByRole("button", { name: /^Started: / }).click();
  await editSheet(page).getByLabel("Started").fill("2026-12-26T19:00");
  await editSheet(page).getByRole("button", { name: "Save" }).click();
  await expect(toast(page, "Fast updated")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Started: Sat 7:00 PM" }),
  ).toBeVisible();
  await expect(page.getByText("Goal reached", { exact: true })).toBeVisible();
  await expect(page.getByText("22m past your goal")).toBeVisible();

  // Ended, by a slip of the finger at first.
  await page.getByRole("button", { name: "Break fast" }).click();
  await expect(page.getByText("Last fast ended")).toBeVisible();
  await expect(page.getByText("18h 22m, goal reached")).toBeVisible();
  await toast(page, "Fast ended").getByRole("button", { name: "Undo" }).click();
  await expect(
    page.getByRole("button", { name: "Started: Sat 7:00 PM" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Break fast" }).click();
  await expect(page.getByText("Last fast ended")).toBeVisible();

  // It is in the history, and its goal can still be put right.
  await openTab(page, "History");
  await expectRows(page, [
    "Sun 27 Dec Sat 7:00 PM to 1:22 PM 18h 22m Goal reached 18h goal",
  ]);
  await historyRows(page).first().getByRole("button").click();
  await editSheet(page).getByLabel("Goal").selectOption("20");
  await expect(editSheet(page).getByRole("status")).toHaveText(
    "Lasted 18h 22m of 20h",
  );
  await editSheet(page).getByRole("button", { name: "Save" }).click();
  await expectRows(page, [
    "Sun 27 Dec Sat 7:00 PM to 1:22 PM 18h 22m Goal not reached 20h goal",
  ]);

  // The figures follow.
  await openTab(page, "Insights");
  await expect(page.getByRole("definition")).toHaveText([
    "18h 22m",
    "Last 30 days",
    "0 of 1",
    "Last 30 days",
    "18h 22m",
    "27 Dec 2026",
    "None yet",
    "Of all time",
  ]);
  await expect(
    page.getByRole("button", { name: "18h 22m of 20h on Sun 27 Dec" }),
  ).toBeVisible();

  // Deleted by mistake, and brought back.
  await openTab(page, "History");
  await historyRows(page).first().getByRole("button").click();
  await editSheet(page).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No fasts yet")).toBeVisible();
  await toast(page, "Fast deleted").getByRole("button", { name: "Undo" }).click();
  await expect(historyRows(page)).toHaveCount(1);

  // And it is all still there the next time the app is opened.
  await page.reload();
  await expectRows(page, [
    "Sun 27 Dec Sat 7:00 PM to 1:22 PM 18h 22m Goal not reached 20h goal",
  ]);
  const rows = await readSessions(page);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    goalHours: 20,
    startedAt: "2026-12-26T18:00:00.000Z",
  });
  expect(rows[0]?.endedAt).toMatch(/^2026-12-27T12:22:\d\d\.\d{3}Z$/);

  await openTab(page, "Today");
  await expect(page.getByText("Last fast ended")).toBeVisible();
  await expect(page.getByText("18h 22m of 20h")).toBeVisible();
  // The next fast starts with the goal that was picked, not the corrected one.
  await expect(
    page.getByRole("button", { name: "Goal: 18 hours" }),
  ).toBeVisible();
});
