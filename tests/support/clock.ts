import type { Page } from "@playwright/test";

/**
 * Installs Playwright's clock in a way the database layer can live with. Use
 * it instead of page.clock.install(). The clock starts at `time` and runs on
 * from there; without one it starts at the real time.
 *
 * The clock replaces the page's Date, but a date made after that still names
 * the browser's own Date as its constructor. Dexie tells a date from a plain
 * object by exactly that: the constructor has to be the page's Date. A date
 * that fails the test is copied as a plain object, which is not a valid index
 * key, so a fast started under the clock is stored and yet never reaches the
 * screen. Making every date name the page's current Date puts that right. It
 * is a getter so that it holds whichever init script happens to run first.
 */
export async function installClock(page: Page, time?: Date) {
  await page.clock.install(time ? { time } : undefined);
  await patchDates(page);
}

/**
 * The part of installClock that has to be repeated for every further page of
 * the same browser context. The clock itself is shared between them.
 */
export async function patchDates(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(Date.prototype, "constructor", {
      configurable: true,
      get: () => globalThis.Date,
      // Assigning still works the usual way: it sets the property on the
      // object that was assigned to.
      set(value: unknown) {
        Object.defineProperty(this, "constructor", {
          value,
          writable: true,
          configurable: true,
        });
      },
    });
  });
}
