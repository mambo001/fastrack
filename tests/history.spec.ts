import { expect, test, type Page } from "@playwright/test";

import { installClock } from "./support/clock";
import { openAppWith, readSessions, type SeedSession } from "./support/db";
import { editSheet, expectRows, historyRows } from "./support/history";
import { openTab } from "./support/nav";

// What the list says depends on the day and the hour, so both are fixed.
test.use({ timezoneId: "Europe/Berlin" });

// A Sunday, early afternoon.
const NOW = new Date("2026-12-27T13:22:45+01:00");
const at = (local: string) => new Date(`${local}+01:00`);

const RUNNING: SeedSession = {
  goalHours: 16,
  startedAt: at("2026-12-27T02:10:30"),
  endedAt: null,
};
// Both times carry seconds, which a time field cannot show.
const REACHED: SeedSession = {
  goalHours: 16,
  startedAt: at("2026-12-25T19:58:30.250"),
  endedAt: at("2026-12-26T12:30:15.500"),
};
const FELL_SHORT: SeedSession = {
  goalHours: 16,
  startedAt: at("2026-12-20T23:25:00"),
  endedAt: at("2026-12-21T12:30:00"),
};
const NOVEMBER: SeedSession = {
  goalHours: 20,
  startedAt: at("2026-11-29T18:00:00"),
  endedAt: at("2026-11-30T14:00:00"),
};
const OVER_NEW_YEAR: SeedSession = {
  goalHours: 16,
  startedAt: at("2025-12-31T20:00:00"),
  endedAt: at("2026-01-01T12:00:00"),
};

async function openHistoryWith(page: Page, fasts: SeedSession[]) {
  await installClock(page, NOW);
  await openAppWith(page, fasts);
  await openTab(page, "History");
  await expect(
    page.getByRole("heading", { level: 1, name: "History" }),
  ).toBeVisible();
}

const months = (page: Page) =>
  page.getByRole("main").getByRole("heading", { level: 2 });
const rowFor = (page: Page, day: string) =>
  historyRows(page).filter({ hasText: day }).getByRole("button");
const startField = (page: Page) => editSheet(page).getByLabel("Started");
const endField = (page: Page) => editSheet(page).getByLabel("Ended");
const save = (page: Page) =>
  editSheet(page).getByRole("button", { name: "Save" });

test("lists every fast under the month it ended in, newest first", async ({
  page,
}) => {
  // Stored oldest first and out of order, as an import can leave them.
  await openHistoryWith(page, [
    NOVEMBER,
    OVER_NEW_YEAR,
    REACHED,
    RUNNING,
    FELL_SHORT,
  ]);

  await expect(months(page)).toHaveText([
    "December 2026",
    "November 2026",
    "January 2026",
  ]);
  // What a screen reader says for each row, which is also what the row shows.
  await expectRows(page, [
    "In progress Sun 2:10 AM to now 11h 12m Still running 16h goal",
    "Sat 26 Dec Fri 7:58 PM to 12:30 PM 16h 31m Goal reached 16h goal",
    "Mon 21 Dec Sun 11:25 PM to 12:30 PM 13h 05m Goal not reached 16h goal",
    "Mon 30 Nov Sun 6:00 PM to 2:00 PM 20h 00m Goal reached 20h goal",
    "Thu 1 Jan Wed 8:00 PM to 12:00 PM 16h 00m Goal reached 16h goal",
  ]);
  const december = page.getByRole("region", { name: "December 2026" });
  await expect(december.getByRole("listitem")).toHaveCount(3);
});

test("says so when there is nothing to list", async ({ page }) => {
  await openHistoryWith(page, []);

  await expect(page.getByText("No fasts yet")).toBeVisible();
  await expect(historyRows(page)).toHaveCount(0);
  await expect(months(page)).toHaveCount(0);
});

test("a tap on a fast opens it with its own times", async ({ page }) => {
  await openHistoryWith(page, [FELL_SHORT, REACHED, RUNNING]);

  await rowFor(page, "Sat 26 Dec").click();

  await expect(startField(page)).toHaveValue("2026-12-25T19:58");
  await expect(endField(page)).toHaveValue("2026-12-26T12:30");
  await expect(editSheet(page).getByLabel("Goal")).toHaveValue("16");
  await expect(editSheet(page).getByRole("status")).toHaveText(
    "Lasted 16h 31m, goal reached",
  );
  // A finished fast is deleted; only a running one is discarded.
  await expect(
    editSheet(page).getByRole("button", { name: "Delete" }),
  ).toBeVisible();
  await expect(
    editSheet(page).getByRole("button", { name: "Discard" }),
  ).toHaveCount(0);

  await page.goBack();
  await expect(editSheet(page)).toBeHidden();
  await expect(
    page.getByRole("heading", { level: 1, name: "History" }),
  ).toBeVisible();

  await rowFor(page, "In progress").click();
  await expect(startField(page)).toHaveValue("2026-12-27T02:10");
  await expect(endField(page)).toHaveCount(0);
  await expect(
    editSheet(page).getByRole("button", { name: "Discard" }),
  ).toBeVisible();
});

test("a corrected end moves the fast to the month it now ends in", async ({
  page,
}) => {
  await openHistoryWith(page, [NOVEMBER, REACHED]);
  await expect(months(page)).toHaveText(["December 2026", "November 2026"]);

  await rowFor(page, "Mon 30 Nov").click();
  await endField(page).fill("2026-12-01T10:00");
  await expect(editSheet(page).getByRole("status")).toHaveText(
    "Lasted 40h 00m, goal reached",
  );
  await save(page).click();

  await expect(months(page)).toHaveText(["December 2026"]);
  await expectRows(page, [
    "Sat 26 Dec Fri 7:58 PM to 12:30 PM 16h 31m Goal reached 16h goal",
    "Tue 1 Dec Sun 6:00 PM to 10:00 AM 40h 00m Goal reached 20h goal",
  ]);
  expect((await readSessions(page))[0]).toEqual({
    id: 1,
    goalHours: 20,
    startedAt: NOVEMBER.startedAt.toISOString(),
    endedAt: "2026-12-01T09:00:00.000Z",
  });
});

test("a time that was not touched keeps its seconds", async ({ page }) => {
  await openHistoryWith(page, [REACHED]);

  await rowFor(page, "Sat 26 Dec").click();
  await startField(page).fill("2026-12-25T20:40");
  await expect(editSheet(page).getByRole("status")).toHaveText(
    "Lasted 15h 50m of 16h",
  );
  await save(page).click();

  await expectRows(page, [
    "Sat 26 Dec Fri 8:40 PM to 12:30 PM 15h 50m Goal not reached 16h goal",
  ]);
  expect(await readSessions(page)).toEqual([
    {
      id: 1,
      goalHours: 16,
      startedAt: "2026-12-25T19:40:00.000Z",
      endedAt: REACHED.endedAt!.toISOString(),
    },
  ]);
});

test("an end that cannot be right is turned down under its field", async ({
  page,
}) => {
  await openHistoryWith(page, [REACHED]);
  await rowFor(page, "Sat 26 Dec").click();

  await endField(page).fill("2026-12-25T19:00");
  await expect(
    editSheet(page).getByText("The end time must be after the start time."),
  ).toBeVisible();
  await expect(endField(page)).toHaveAttribute("aria-invalid", "true");
  await expect(endField(page)).toHaveAccessibleDescription(
    "The end time must be after the start time.",
  );
  await expect(startField(page)).not.toHaveAttribute("aria-invalid");
  await expect(editSheet(page).getByRole("status")).toHaveText(
    "Fix the end time to save.",
  );
  await expect(save(page)).toBeDisabled();

  await endField(page).fill("2026-12-27T20:00");
  await expect(
    editSheet(page).getByText("The end time cannot be in the future."),
  ).toBeVisible();
  await expect(save(page)).toBeDisabled();

  await endField(page).fill("2026-12-26T13:00");
  await expect(save(page)).toBeEnabled();
  await expect(editSheet(page).getByRole("status")).toHaveText(
    "Lasted 17h 01m, goal reached",
  );
  // Nothing was written along the way.
  expect((await readSessions(page))[0]?.endedAt).toBe(
    REACHED.endedAt!.toISOString(),
  );
});

test("a deleted fast leaves the list, and Undo puts it back in place", async ({
  page,
}) => {
  await openHistoryWith(page, [NOVEMBER, FELL_SHORT, REACHED]);
  const before = await readSessions(page);

  await rowFor(page, "Mon 21 Dec").click();
  await editSheet(page).getByRole("button", { name: "Delete" }).click();

  await expect(historyRows(page)).toHaveCount(2);
  await expect(rowFor(page, "Mon 21 Dec")).toHaveCount(0);
  const toast = page.getByRole("status").filter({ hasText: "Fast deleted" });
  await expect(toast).toBeVisible();

  await toast.getByRole("button", { name: "Undo" }).click();

  await expect(historyRows(page)).toContainText([
    "Sat 26 Dec",
    "Mon 21 Dec",
    "Mon 30 Nov",
  ]);
  expect(await readSessions(page)).toEqual(before);
});

test("the navigation stays put under a long list", async ({ page }) => {
  // Sixty days of fasts, far more than fit on a screen.
  const many = Array.from({ length: 60 }, (_, index): SeedSession => {
    const endedAt = new Date(at("2026-12-26T12:30:00").getTime() - index * 86_400_000);
    return {
      goalHours: 16,
      startedAt: new Date(endedAt.getTime() - 16.5 * 3_600_000),
      endedAt,
    };
  });
  await openHistoryWith(page, many);
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(historyRows(page)).toHaveCount(60);
  await expect(nav).toBeInViewport({ ratio: 1 });

  await historyRows(page).last().scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 20_000);

  await expect(nav).toBeInViewport({ ratio: 1 });
  // The last fast ends up above the navigation, not under it.
  const [last, bar] = await Promise.all([
    historyRows(page).last().boundingBox(),
    nav.boundingBox(),
  ]);
  expect(last!.y + last!.height).toBeLessThanOrEqual(bar!.y);
  await historyRows(page).last().getByRole("button").click();
  await expect(editSheet(page)).toBeVisible();
});

for (const size of [
  { width: 360, height: 640 },
  { width: 320, height: 568 },
]) {
  test.describe(`on a ${size.width} by ${size.height} screen`, () => {
    test.use({ viewport: size });

    test("no row is wider than the screen", async ({ page }) => {
      await openHistoryWith(page, [
        // The longest a row gets: a start more than a week before the end.
        {
          goalHours: 72,
          startedAt: at("2026-11-28T22:48:00"),
          endedAt: at("2026-12-10T22:45:00"),
        },
        REACHED,
        RUNNING,
      ]);
      await expect(historyRows(page)).toHaveCount(3);

      const sideways = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(sideways).toBe(0);
      for (const row of await historyRows(page).all()) {
        const box = await row.boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
        // Every word of the row is inside it.
        const spill = await row.evaluate(
          (element) => element.scrollWidth - element.clientWidth,
        );
        expect(spill).toBe(0);
      }
    });

    test("the sheet for a finished fast fits, error and all", async ({
      page,
    }) => {
      await openHistoryWith(page, [REACHED]);
      await rowFor(page, "Sat 26 Dec").click();
      await endField(page).fill("2026-12-25T19:00");
      await expect(
        editSheet(page).getByText("The end time must be after the start time."),
      ).toBeVisible();

      for (const part of [
        editSheet(page).getByRole("heading", { name: "Edit fast" }),
        startField(page),
        endField(page),
        editSheet(page).getByLabel("Goal"),
        editSheet(page).getByRole("button", { name: "Delete" }),
        editSheet(page).getByRole("button", { name: "Cancel" }),
        save(page),
      ]) {
        await expect(part).toBeInViewport({ ratio: 1 });
      }
    });
  });
}
