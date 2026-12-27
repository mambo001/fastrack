import { expect, test, type Locator, type Page } from "@playwright/test";

import { installClock } from "./support/clock";
import { finished, openAppWith, readSessions, running } from "./support/db";
import { openTab } from "./support/nav";
import { tap } from "./support/tap";

const goalRow = (page: Page) => page.getByRole("button", { name: /^Goal: / });
const goalSheet = (page: Page) =>
  page.getByRole("dialog", { name: "Fasting goal" });

test.describe("the goal sheet", () => {
  test("lists every goal with the time it would end", async ({ page }) => {
    await page.goto("./");
    await goalRow(page).click();

    const options = goalSheet(page).getByRole("radio");
    await expect(options).toHaveCount(7);
    await expect(options).toContainText([
      "16 hours",
      "18 hours",
      "20 hours",
      "24 hours",
      "36 hours",
      "48 hours",
      "72 hours",
    ]);
    for (const option of await options.all()) {
      await expect(option).toContainText(/until \w{3} \d{1,2}:\d{2} [AP]M$/);
    }
    await expect(goalSheet(page).getByRole("radio", { checked: true })).toHaveText(
      /^16 hours/,
    );
  });

  test("picking a goal closes the sheet and shows the choice", async ({
    page,
  }) => {
    await page.goto("./");
    await goalRow(page).click();
    await goalSheet(page).getByRole("radio", { name: /^20 hours/ }).click();

    await expect(goalSheet(page)).toBeHidden();
    await expect(goalRow(page)).toHaveAccessibleName("Goal: 20 hours");

    await goalRow(page).click();
    await expect(goalSheet(page).getByRole("radio", { checked: true })).toHaveText(
      /^20 hours/,
    );
  });

  test("the back button closes it and stays on the screen", async ({ page }) => {
    await page.goto("./");
    await goalRow(page).click();
    await expect(goalSheet(page)).toBeVisible();

    await page.goBack();

    await expect(goalSheet(page)).toBeHidden();
    await expect(
      page.getByRole("heading", { level: 1, name: "Today" }),
    ).toBeVisible();
    await expect(goalRow(page)).toHaveAccessibleName("Goal: 16 hours");
  });

  test("the Escape key and a tap outside close it without a choice", async ({
    page,
  }) => {
    await page.goto("./");
    await goalRow(page).click();
    await expect(goalSheet(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(goalSheet(page)).toBeHidden();

    await goalRow(page).click();
    await expect(goalSheet(page)).toBeVisible();
    // Taps are held back for a moment after the sheet has come up.
    await page.waitForTimeout(800);
    // The top of the screen, well clear of the sheet.
    await page.mouse.click(180, 40);
    await expect(goalSheet(page)).toBeHidden();
    await expect(goalRow(page)).toHaveAccessibleName("Goal: 16 hours");
  });

  test("closing it leaves no stray step in the back history", async ({
    page,
  }) => {
    await page.goto("./");
    await openTab(page, "History");
    await openTab(page, "Today");
    await goalRow(page).click();
    await goalSheet(page).getByRole("radio", { name: /^18 hours/ }).click();
    await expect(goalSheet(page)).toBeHidden();

    await page.goBack();

    await expect(
      page.getByRole("heading", { level: 1, name: "History" }),
    ).toBeVisible();
  });

  test("can be closed again after the forward button brought it back", async ({
    page,
  }) => {
    await page.goto("./");
    await goalRow(page).click();
    await expect(goalSheet(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(goalSheet(page)).toBeHidden();

    await page.goForward();
    await expect(goalSheet(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(goalSheet(page)).toBeHidden();

    // And once more, this time by picking.
    await page.goForward();
    await expect(goalSheet(page)).toBeVisible();
    await goalSheet(page).getByRole("radio", { name: /^20 hours/ }).click();
    await expect(goalSheet(page)).toBeHidden();
    await expect(goalRow(page)).toHaveAccessibleName("Goal: 20 hours");
    await expect(
      page.getByRole("heading", { level: 1, name: "Today" }),
    ).toBeVisible();
  });

  test("is still open after a reload, and closes as before", async ({
    page,
  }) => {
    await page.goto("./");
    await openTab(page, "History");
    await openTab(page, "Today");
    await goalRow(page).click();
    await expect(goalSheet(page)).toBeVisible();

    await page.reload();
    await expect(goalSheet(page)).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(goalSheet(page)).toBeHidden();
    await expect(
      page.getByRole("heading", { level: 1, name: "Today" }),
    ).toBeVisible();
    // One step back is the screen before, not the sheet again.
    await page.goBack();
    await expect(
      page.getByRole("heading", { level: 1, name: "History" }),
    ).toBeVisible();
  });

  test("closes without leaving the app when there is nothing to go back to", async ({
    page,
  }) => {
    await page.goto("./");
    await expect(page.getByRole("button", { name: "Start fast" })).toBeVisible();
    // The sheet's step is made the first one the app knows of.
    await page.evaluate(() =>
      history.replaceState(
        { ...history.state, usr: { sheet: { kind: "goal" } }, idx: 0 },
        "",
      ),
    );
    await page.reload();
    await expect(goalSheet(page)).toBeVisible();

    await goalSheet(page).getByRole("radio", { name: /^18 hours/ }).click();

    await expect(goalSheet(page)).toBeHidden();
    await expect(goalRow(page)).toHaveAccessibleName("Goal: 18 hours");
    await expect(page).toHaveURL(/\/fastrack\/(#\/)?$/);
    // It stays closed over a reload too.
    await page.reload();
    await expect(goalRow(page)).toBeVisible();
    await expect(goalSheet(page)).toBeHidden();
  });

  test("a double tap on a goal does not start a fast", async ({ page }) => {
    await installClock(page);
    await page.goto("./");
    const start = page.getByRole("button", { name: "Start fast" });
    await expect(start).toBeVisible();
    // Time stands still, so the moment in which taps are held back lasts
    // until the clock is moved on.
    await page.clock.pauseAt(new Date(Date.now() + 60_000));

    await goalRow(page).click();
    await page.clock.runFor(1000);
    await goalSheet(page).getByRole("radio", { name: /^24 hours/ }).click();
    // Long enough for the sheet to be gone, not for taps to be let through.
    await page.clock.runFor(400);
    await expect(goalSheet(page)).toBeHidden();
    await tap(page, start);
    await page.waitForTimeout(300);

    expect(await readSessions(page)).toHaveLength(0);

    await page.clock.runFor(1000);
    await start.click();
    await expect(page.getByRole("button", { name: "Break fast" })).toBeVisible();
    expect((await readSessions(page))[0]?.goalHours).toBe(24);
  });

  test("is not offered while a fast is running", async ({ page }) => {
    await openAppWith(page, [running(3)]);
    await expect(page.getByRole("button", { name: "Break fast" })).toBeVisible();
    await expect(page.getByText("If you start now")).toBeHidden();
  });
});

test.describe("what Today says", () => {
  test("before the first fast", async ({ page }) => {
    await page.goto("./");
    await expect(page.getByText("Not fasting")).toBeVisible();
    await expect(page.getByText("Start your first fast below")).toBeVisible();
    await expect(page.getByText("If you start now")).toBeVisible();
  });

  test("during a fast: how long it has run, how long is left, when it ends", async ({
    page,
  }) => {
    await installClock(page);
    await openAppWith(page, [running(11.5, 16)]);

    await expect(page.getByText("Fasting for")).toBeVisible();
    await expect(page.getByText(/^11:30:\d\d$/)).toBeVisible();
    await expect(page.getByText("4h 30m to go")).toBeVisible();
    await expect(page.getByRole("img", { name: "71% of 16 hours" })).toBeVisible();
    await expect(page.getByText("Started")).toBeVisible();
    await expect(page.getByText(/^16 hours, \w{3} \d{1,2}:\d{2} [AP]M$/)).toBeVisible();
  });

  test("after a fast that fell short of its goal", async ({ page }) => {
    await installClock(page);
    await openAppWith(page, [finished(30, 17), finished(14, 13)]);

    await expect(page.getByText("Last fast ended")).toBeVisible();
    await expect(page.getByText("1h 00m ago")).toBeVisible();
    await expect(page.getByText("13h 00m of 16h")).toBeVisible();
  });
});

/** True when two elements share any part of the screen. */
async function overlap(a: Locator, b: Locator) {
  const [first, second] = await Promise.all([a.boundingBox(), b.boundingBox()]);
  if (!first || !second) throw new Error("An element is not on screen.");
  return !(
    first.x + first.width <= second.x ||
    second.x + second.width <= first.x ||
    first.y + first.height <= second.y ||
    second.y + second.height <= first.y
  );
}

const pageScroll = (page: Page) =>
  page.evaluate(() => ({
    sideways:
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
    down:
      document.documentElement.scrollHeight -
      document.documentElement.clientHeight,
  }));

for (const size of [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
]) {
  test.describe(`on a ${size.width} by ${size.height} screen`, () => {
    test.use({ viewport: size });

    test("Today fits without scrolling and nothing overlaps", async ({
      page,
    }) => {
      await openAppWith(page, [finished(40, 17), running(11.5, 16)]);
      const ring = page.getByRole("img", { name: /of 16 hours$/ });
      const action = page.getByRole("button", { name: "Break fast" });
      const nav = page.getByRole("navigation", { name: "Main" });
      const started = page.getByText("Started");
      await expect(action).toBeVisible();

      expect(await pageScroll(page)).toEqual({ sideways: 0, down: 0 });
      for (const part of [ring, started, action, nav]) {
        await expect(part).toBeInViewport({ ratio: 1 });
      }
      expect(await overlap(ring, started)).toBe(false);
      expect(await overlap(action, nav)).toBe(false);
      // The clock stays inside the ring.
      const clock = page.getByText(/^11:30:\d\d$/);
      const [ringBox, clockBox] = await Promise.all([
        ring.boundingBox(),
        clock.boundingBox(),
      ]);
      expect(clockBox!.x).toBeGreaterThan(ringBox!.x + 12);
      expect(clockBox!.x + clockBox!.width).toBeLessThan(
        ringBox!.x + ringBox!.width - 12,
      );
    });

    test("the toast after breaking a fast does not cover the button", async ({
      page,
    }) => {
      await openAppWith(page, [running(5)]);
      await page.getByRole("button", { name: "Break fast" }).click();
      const toast = page.getByRole("status").filter({ hasText: "Fast ended" });
      const start = page.getByRole("button", { name: "Start fast" });
      await expect(toast).toBeVisible();
      await expect(start).toBeVisible();

      await expect(toast).toBeInViewport({ ratio: 1 });
      expect(await overlap(toast, start)).toBe(false);
      expect(await overlap(toast, page.getByRole("navigation"))).toBe(false);
      // The goal can still be changed while the toast is up.
      expect(await overlap(toast, goalRow(page))).toBe(false);
    });
  });
}

test.describe("a toast that is still up when a sheet opens", () => {
  /** What is on top at a point of the screen: the toast, a sheet, or the page. */
  const onTopAt = (page: Page, x: number, y: number) =>
    page.evaluate(
      ([left, top]) => {
        const element = document.elementFromPoint(left ?? 0, top ?? 0);
        if (element?.closest('[role="status"]')) return "toast";
        if (element?.closest(".MuiModal-root")) return "sheet";
        return "page";
      },
      [x, y],
    );
  const middle = (box: { x: number; y: number; width: number; height: number }) =>
    [box.x + box.width / 2, box.y + box.height / 2] as const;

  test("the Undo of an ended fast cannot be tapped through the goal sheet", async ({
    page,
  }) => {
    await openAppWith(page, [running(5)]);
    await page.getByRole("button", { name: "Break fast" }).click();
    const undo = page.getByRole("button", { name: "Undo" });
    await expect(undo).toBeVisible();
    const [x, y] = middle((await undo.boundingBox())!);

    await goalRow(page).click();
    await expect(goalSheet(page)).toBeVisible();
    // Past the moment in which every tap is held back anyway.
    await page.waitForTimeout(800);

    expect(await onTopAt(page, x, y)).toBe("sheet");
    await page.mouse.click(x, y);
    await page.waitForTimeout(300);
    // Whatever that tap picked or closed, the fast stays ended.
    expect((await readSessions(page))[0]?.endedAt).not.toBeNull();
    await expect(page.getByRole("button", { name: "Break fast" })).toBeHidden();
  });

  test("the Undo of a saved change cannot be tapped through the edit sheet", async ({
    page,
  }) => {
    await openAppWith(page, [running(5, 16)]);
    const started = page.getByRole("button", { name: /^Started: / });
    const sheet = page.getByRole("dialog", { name: "Edit fast" });
    await started.click();
    await sheet.getByLabel("Goal").selectOption("18");
    await sheet.getByRole("button", { name: "Save" }).click();
    const undo = page.getByRole("button", { name: "Undo" });
    await expect(undo).toBeVisible();
    const [x, y] = middle((await undo.boundingBox())!);

    await started.click();
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(800);

    expect(await onTopAt(page, x, y)).toBe("sheet");
    await page.mouse.click(x, y);
    await page.waitForTimeout(300);
    expect((await readSessions(page))[0]?.goalHours).toBe(18);
  });
});
