import { expect, test } from "@playwright/test";

import { installClock } from "./support/clock";
import { finished, openAppWith, running } from "./support/db";

test("the screen says so once the goal is reached", async ({ page }) => {
  await installClock(page);
  // 15 hours into a 16 hour fast.
  await openAppWith(page, [running(15, 16)]);
  await expect(page.getByText("Fasting for")).toBeVisible();
  await expect(page.getByText(/^(1h 00m|\d+m) to go$/)).toBeVisible();
  await expect(page.getByText("Goal reached")).toBeHidden();

  await page.clock.fastForward("01:00:05");

  await expect(page.getByText("Goal reached")).toBeVisible();
  await expect(page.getByText("Reached just now")).toBeVisible();
  await expect(page.getByText("Fasting for")).toBeHidden();

  await page.clock.fastForward("00:30:00");

  await expect(page.getByText("30m past your goal")).toBeVisible();
});

test("the time since the last fast keeps up with the clock", async ({
  page,
}) => {
  await installClock(page);
  // A 16 hour fast that ended an hour ago.
  await openAppWith(page, [finished(17, 16)]);
  await expect(page.getByText("1h 00m ago")).toBeVisible();
  await expect(page.getByText("16h 00m, goal reached")).toBeVisible();

  // The app stays open; nobody touches it.
  await page.clock.fastForward("02:00:00");

  await expect(page.getByText("3h 00m ago")).toBeVisible();
});
