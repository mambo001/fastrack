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
