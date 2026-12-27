import { expect, test } from "@playwright/test";

test("start a fast, break it, see it in history", async ({ page }) => {
  await page.goto("./");

  await page.getByRole("button", { name: "Start Fasting" }).click();
  await expect(page.getByRole("button", { name: "Break Fast" })).toBeVisible();
  await expect(page.getByText(/^Remaining/)).toBeVisible();

  await page.getByRole("button", { name: "Break Fast" }).click();
  await expect(
    page.getByRole("button", { name: "Start Fasting" }),
  ).toBeVisible();
  await expect(page.getByText("Time since last fast")).toBeVisible();

  await page.getByRole("button", { name: "Me", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
});
