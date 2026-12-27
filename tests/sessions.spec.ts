import { expect, test, type Locator, type Page } from "@playwright/test";

import { installClock } from "./support/clock";
import { finished, openAppWith, readSessions, running } from "./support/db";

const openHistory = (page: Page) =>
  page.getByRole("button", { name: "Me", exact: true }).click();
const openToday = (page: Page) =>
  page.getByRole("button", { name: "Today", exact: true }).click();

/**
 * Presses the middle of an element the way a finger does: without waiting
 * for it to be ready, and whatever state it is in.
 */
async function tap(page: Page, element: Locator) {
  const box = await element.boundingBox();
  if (!box) throw new Error("The element is not on screen.");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test.describe("deleting a fast", () => {
  test("it stays deleted after leaving the page and after a reload", async ({
    page,
  }) => {
    await openAppWith(page, [finished(72, 17), finished(24, 16)]);
    await openHistory(page);
    const rows = page.locator("tbody tr");
    await expect(rows).toHaveCount(2);

    await rows.first().getByRole("button").click();
    await expect(rows).toHaveCount(1);

    // The old app brought deleted rows back at exactly this point.
    await openToday(page);
    await openHistory(page);
    await expect(rows).toHaveCount(1);

    await page.reload();
    await expect(rows).toHaveCount(1);
    expect(await readSessions(page)).toHaveLength(1);
  });

  test("undo puts it back exactly as it was", async ({ page }) => {
    await openAppWith(page, [finished(72, 17), finished(24, 16)]);
    const before = await readSessions(page);
    await openHistory(page);
    const rows = page.locator("tbody tr");

    await rows.first().getByRole("button").click();
    await expect(rows).toHaveCount(1);
    await page.getByRole("button", { name: "Undo" }).click();

    await expect(rows).toHaveCount(2);
    expect(await readSessions(page)).toEqual(before);
  });

  test("undo is still offered after deleting a second one", async ({
    page,
  }) => {
    await openAppWith(page, [finished(72, 17), finished(24, 16)]);
    await openHistory(page);
    const rows = page.locator("tbody tr");

    await rows.first().getByRole("button").click();
    await expect(rows).toHaveCount(1);
    await rows.first().getByRole("button").click();
    await expect(rows).toHaveCount(0);

    await expect(page.getByText("Session deleted")).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(rows).toHaveCount(1);
  });

  test("a tap elsewhere does not take the undo away", async ({ page }) => {
    await openAppWith(page, [finished(24, 16)]);
    await openHistory(page);
    await page.locator("tbody tr").first().getByRole("button").click();
    await expect(page.getByText("Session deleted")).toBeVisible();

    await page.getByText("Recent sessions").click();

    await expect(page.getByText("Session deleted")).toBeVisible();
  });

  test("deleting the running fast stops it", async ({ page }) => {
    await openAppWith(page, [running(3)]);
    await expect(page.getByRole("button", { name: "Break Fast" })).toBeVisible();

    await openHistory(page);
    await page.locator("tbody tr").first().getByRole("button").click();
    await openToday(page);

    await expect(
      page.getByRole("button", { name: "Start Fasting" }),
    ).toBeVisible();
  });
});

test.describe("starting and breaking a fast", () => {
  test("two taps before the screen has caught up start only one fast", async ({
    page,
  }) => {
    await page.goto("./");
    const start = page.getByRole("button", { name: "Start Fasting" });
    await expect(start).toBeVisible();

    // Both clicks arrive before anything is redrawn, so the button cannot
    // have reacted to the first one yet. Only the check inside startSession
    // stands between the second click and a second fast.
    await start.evaluate((button: HTMLElement) => {
      button.click();
      button.click();
    });

    await expect(page.getByRole("button", { name: "Break Fast" })).toBeVisible();
    const rows = await readSessions(page);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.endedAt).toBeNull();
  });

  test("breaking a fast can be undone", async ({ page }) => {
    await openAppWith(page, [running(5)]);
    const before = await readSessions(page);

    await page.getByRole("button", { name: "Break Fast" }).click();
    await expect(
      page.getByRole("button", { name: "Start Fasting" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();

    await expect(page.getByRole("button", { name: "Break Fast" })).toBeVisible();
    expect(await readSessions(page)).toEqual(before);
  });
});

test.describe("the second tap of a double tap", () => {
  // What is under the finger can change between the two taps: Start turns
  // into Break, the next row moves up, a toast slides in. The app ignores
  // taps on those for a moment. Time is stopped here, so that moment lasts
  // until the test moves the clock on.
  const stopTheClock = (page: Page) =>
    page.clock.pauseAt(new Date(Date.now() + 60_000));
  // Long enough for a tap that did get through to have reached the database.
  const letItSink = (page: Page) => page.waitForTimeout(300);

  test.beforeEach(async ({ page }) => {
    await installClock(page);
  });

  test("does not break the fast that the first tap started", async ({
    page,
  }) => {
    await page.goto("./");
    const start = page.getByRole("button", { name: "Start Fasting" });
    const stop = page.getByRole("button", { name: "Break Fast" });
    await expect(start).toBeVisible();
    await stopTheClock(page);

    await start.click();
    await expect(stop).toBeDisabled();
    await tap(page, stop);
    await letItSink(page);

    await expect(page.getByText("Fast ended")).toBeHidden();
    expect((await readSessions(page)).map((row) => row.endedAt)).toEqual([
      null,
    ]);

    await page.clock.runFor(1000);
    await expect(stop).toBeEnabled();
  });

  test("does not start a fast after the first tap broke one", async ({
    page,
  }) => {
    await openAppWith(page, [running(5)]);
    const start = page.getByRole("button", { name: "Start Fasting" });
    const stop = page.getByRole("button", { name: "Break Fast" });
    const undo = page.getByRole("button", { name: "Undo" });
    await expect(stop).toBeVisible();
    await stopTheClock(page);

    await stop.click();
    await expect(start).toBeDisabled();
    await tap(page, start);
    await letItSink(page);

    expect(await readSessions(page)).toHaveLength(1);
    // A fast started by accident would also have taken the undo away.
    await expect(undo).toBeVisible();

    await page.clock.runFor(1000);
    await expect(start).toBeEnabled();

    // Undo swaps the button back, so the same applies again.
    await undo.click();
    await expect(stop).toBeDisabled();
    await page.clock.runFor(1000);
    await expect(stop).toBeEnabled();
  });

  test("does not delete the fast that moved up under the finger", async ({
    page,
  }) => {
    await openAppWith(page, [finished(72, 17), finished(24, 16)]);
    await openHistory(page);
    const rows = page.locator("tbody tr");
    const undo = page.getByRole("button", { name: "Undo" });
    await expect(rows).toHaveCount(2);
    await stopTheClock(page);

    await rows.first().getByRole("button").click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first().getByRole("button")).toBeDisabled();
    await tap(page, rows.first().getByRole("button"));
    // Nor may it land on the toast and throw the undo away.
    await expect(undo).toBeDisabled();
    await tap(page, page.getByRole("button", { name: "close" }));
    await letItSink(page);

    await expect(rows).toHaveCount(1);
    expect(await readSessions(page)).toHaveLength(1);
    await expect(undo).toBeVisible();

    await page.clock.runFor(1000);
    await expect(rows.first().getByRole("button")).toBeEnabled();
    await undo.click();
    await expect(rows).toHaveCount(2);
  });
});

test("opening the app during a fast never shows the idle screen first", async ({
  page,
}) => {
  // Records every button label that is ever rendered, however briefly.
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { seenButtons: string[] }).seenButtons = seen;
    new MutationObserver(() => {
      for (const button of document.querySelectorAll("button")) {
        const label = button.textContent?.trim() ?? "";
        if (label && !seen.includes(label)) seen.push(label);
      }
    }).observe(document, { childList: true, subtree: true });
  });

  await openAppWith(page, [running(3)]);
  await expect(page.getByRole("button", { name: "Break Fast" })).toBeVisible();

  const seen = await page.evaluate(
    () => (window as unknown as { seenButtons: string[] }).seenButtons,
  );
  expect(seen).toContain("Break Fast");
  expect(seen).not.toContain("Start Fasting");
});

test("the chosen goal is remembered after a reload", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "16", exact: true }).click();
  await page.getByRole("menuitem", { name: "18", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "18", exact: true }),
  ).toBeVisible();

  await page.reload();

  await expect(
    page.getByRole("button", { name: "18", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start Fasting" }).click();
  await expect(page.getByRole("button", { name: "Break Fast" })).toBeVisible();
  expect((await readSessions(page))[0]?.goalHours).toBe(18);
});

test("starting a fast asks the browser to keep the data", async ({ page }) => {
  type Counted = Window & { persistRequests: number };
  await page.addInitScript(() => {
    (window as unknown as Counted).persistRequests = 0;
    navigator.storage.persist = () => {
      (window as unknown as Counted).persistRequests++;
      return Promise.resolve(true);
    };
  });
  const requests = () =>
    page.evaluate(() => (window as unknown as Counted).persistRequests);

  await page.goto("./");
  await expect(
    page.getByRole("button", { name: "Start Fasting" }),
  ).toBeVisible();
  expect(await requests()).toBe(0);

  await page.getByRole("button", { name: "Start Fasting" }).click();
  await expect(page.getByRole("button", { name: "Break Fast" })).toBeVisible();
  await expect.poll(requests).toBe(1);
});
