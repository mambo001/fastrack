import { expect, type Locator, type Page } from "@playwright/test";

/** The fasts listed on the History screen, newest first. */
export const historyRows = (page: Page) =>
  page.getByRole("main").getByRole("listitem");

export const editSheet = (page: Page) =>
  page.getByRole("dialog", { name: "Edit fast" });

/** Removes a fast the way a person does: open it, then Delete or Discard. */
export async function removeFast(page: Page, row: Locator) {
  await row.getByRole("button").click();
  await editSheet(page)
    .getByRole("button", { name: /^(Delete|Discard)$/ })
    .click();
}

/**
 * Checks what every row says, top to bottom. A row's name is what a screen
 * reader reads out for it, which is all the row shows.
 */
export async function expectRows(page: Page, names: readonly string[]) {
  const rows = historyRows(page).getByRole("button");
  await expect(rows).toHaveCount(names.length);
  for (let index = 0; index < names.length; index++) {
    await expect(rows.nth(index)).toHaveAccessibleName(names[index] ?? "");
  }
}
