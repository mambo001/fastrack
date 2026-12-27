import { expect, test } from "@playwright/test";

import { historyRows } from "./support/history";
import { openTab } from "./support/nav";

test("start a fast, break it, see it in history", async ({ page }) => {
  await page.goto("./");

  await page.getByRole("button", { name: "Start fast" }).click();
  await expect(page.getByRole("button", { name: "Break fast" })).toBeVisible();
  await expect(page.getByText("Fasting for")).toBeVisible();

  await page.getByRole("button", { name: "Break fast" }).click();
  await expect(
    page.getByRole("button", { name: "Start fast" }),
  ).toBeVisible();
  await expect(page.getByText("Last fast ended")).toBeVisible();

  await openTab(page, "History");
  await expect(historyRows(page)).toHaveCount(1);
});

test("the navigation reaches every screen and marks the current one", async ({
  page,
}) => {
  await page.goto("./");
  const nav = page.getByRole("navigation", { name: "Main" });

  for (const tab of ["History", "Insights", "Settings", "Today"] as const) {
    await openTab(page, tab);
    await expect(page.getByRole("heading", { level: 1, name: tab })).toBeVisible();
    await expect(nav.getByRole("link", { name: tab })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  }
});

test("an address from before the redesign still opens the history", async ({
  page,
}) => {
  await page.goto("./#/profile/me");
  await expect(
    page.getByRole("heading", { level: 1, name: "History" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/#\/history$/);
});

test("an unknown address opens Today", async ({ page }) => {
  await page.goto("./#/no/such/page");
  await expect(
    page.getByRole("heading", { level: 1, name: "Today" }),
  ).toBeVisible();
});
