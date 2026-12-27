import { expect, test } from "@playwright/test";

import { installClock } from "./support/clock";
import { finished, openAppWith, running } from "./support/db";

test("the countdown flips to extra time once the goal is reached", async ({
  page,
}) => {
  await installClock(page);
  // 15 hours into a 16 hour fast.
  await openAppWith(page, [running(15, 16)]);
  await expect(page.getByText(/^Remaining \(\d+%\)$/)).toBeVisible();
  await expect(page.getByText("Goal reached!")).toBeHidden();

  await page.clock.fastForward("01:00:05");

  await expect(page.getByText("Goal reached!")).toBeVisible();
  await expect(page.getByText("Extra time")).toBeVisible();
});

test("the time since the last fast keeps up with the clock", async ({
  page,
}) => {
  await installClock(page);
  // A 16 hour fast that ended an hour ago.
  await openAppWith(page, [finished(17, 16)]);
  await expect(page.getByText("about 1 hour")).toBeVisible();

  // The app stays open; nobody touches it.
  await page.clock.fastForward("02:00:00");

  await expect(page.getByText("about 3 hours")).toBeVisible();
});
