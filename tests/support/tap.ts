import type { Locator, Page } from "@playwright/test";

/**
 * Presses the middle of an element the way a finger does: without waiting
 * for it to be ready, and whatever is in front of it.
 */
export async function tap(page: Page, element: Locator) {
  const box = await element.boundingBox();
  if (!box) throw new Error("The element is not on screen.");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
