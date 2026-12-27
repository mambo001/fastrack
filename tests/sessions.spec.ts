import { expect, test, type Page } from "@playwright/test";

import { finished, openAppWith, readSessions, running } from "./support/db";

const openHistory = (page: Page) =>
  page.getByRole("button", { name: "Me", exact: true }).click();
const openToday = (page: Page) =>
  page.getByRole("button", { name: "Today", exact: true }).click();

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
  test("a double click starts only one fast", async ({ page }) => {
    await page.goto("./");

    await page.getByRole("button", { name: "Start Fasting" }).dblclick();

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
