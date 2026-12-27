import type { Page } from "@playwright/test";

type Tab = "Today" | "History" | "Insights" | "Settings";

/** Goes to a screen the way a person does: through the bottom navigation. */
export async function openTab(page: Page, tab: Tab) {
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: tab, exact: true })
    .click();
}
