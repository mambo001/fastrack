import { expect, test, type Page } from "@playwright/test";

import { installClock, patchDates } from "./support/clock";
import { openAppWith, readSessions, type SeedSession } from "./support/db";

// What the screen says depends on the day and the hour, so both are fixed.
test.use({ timezoneId: "Europe/Berlin" });

// A Sunday, early afternoon.
const NOW = new Date("2026-12-27T13:22:45+01:00");
// Started in the small hours, with seconds that a time field cannot show.
const RUNNING: SeedSession = {
  goalHours: 16,
  startedAt: new Date("2026-12-27T02:10:30.250+01:00"),
  endedAt: null,
};

const sheet = (page: Page) => page.getByRole("dialog", { name: "Edit fast" });
const startField = (page: Page) => sheet(page).getByLabel("Started");
const goalField = (page: Page) => sheet(page).getByLabel("Goal");
const save = (page: Page) => sheet(page).getByRole("button", { name: "Save" });
const startedRow = (page: Page) =>
  page.getByRole("button", { name: /^Started: / });

async function openEditSheet(page: Page) {
  await installClock(page, NOW);
  await openAppWith(page, [RUNNING]);
  await startedRow(page).click();
  await expect(sheet(page)).toBeVisible();
}

test("shows the fast as it is stored", async ({ page }) => {
  await openEditSheet(page);

  await expect(startField(page)).toHaveValue("2026-12-27T02:10");
  await expect(goalField(page)).toHaveValue("16");
  await expect(sheet(page).getByLabel("Ended")).toHaveCount(0);
  await expect(sheet(page).getByRole("status")).toHaveText(
    "Fasting for 11h 12m, 4h 48m to go",
  );
  await expect(save(page)).toBeEnabled();
});

test("the goal row opens the same sheet", async ({ page }) => {
  await installClock(page, NOW);
  await openAppWith(page, [RUNNING]);
  await page.getByRole("button", { name: /^Goal: / }).click();

  await expect(startField(page)).toHaveValue("2026-12-27T02:10");
});

test("a start that was logged late can be moved back", async ({ page }) => {
  await openEditSheet(page);

  await startField(page).fill("2026-12-26T20:10");
  await expect(sheet(page).getByRole("status")).toHaveText(
    "Fasting for 17h 12m, goal reached",
  );
  await save(page).click();

  await expect(sheet(page)).toBeHidden();
  await expect(startedRow(page)).toHaveAccessibleName("Started: Sat 8:10 PM");
  await expect(
    page.getByRole("button", { name: "Goal: 16 hours, Sun 12:10 PM" }),
  ).toBeVisible();
  await expect(page.getByText("Goal reached", { exact: true })).toBeVisible();
  await expect(page.getByText("1h 12m past your goal")).toBeVisible();
  expect(await readSessions(page)).toEqual([
    {
      id: 1,
      goalHours: 16,
      startedAt: "2026-12-26T19:10:00.000Z",
      endedAt: null,
    },
  ]);
});

test("changing only the goal leaves the start time exactly as it was", async ({
  page,
}) => {
  await openEditSheet(page);

  await goalField(page).selectOption("18");
  await expect(sheet(page).getByRole("status")).toHaveText(
    "Fasting for 11h 12m, 6h 48m to go",
  );
  await save(page).click();

  await expect(
    page.getByRole("button", { name: "Goal: 18 hours, Sun 8:10 PM" }),
  ).toBeVisible();
  // To the millisecond, not rounded to the minute the field shows.
  expect(await readSessions(page)).toEqual([
    {
      id: 1,
      goalHours: 18,
      startedAt: RUNNING.startedAt.toISOString(),
      endedAt: null,
    },
  ]);
});

test("a start in the future is turned down in words", async ({ page }) => {
  await openEditSheet(page);

  await startField(page).fill("2026-12-27T18:30");

  await expect(
    sheet(page).getByText("The start time cannot be in the future."),
  ).toBeVisible();
  await expect(startField(page)).toHaveAttribute("aria-invalid", "true");
  await expect(startField(page)).toHaveAccessibleDescription(
    "The start time cannot be in the future.",
  );
  await expect(sheet(page).getByRole("status")).toHaveText(
    "Fix the start time to save.",
  );
  await expect(save(page)).toBeDisabled();

  // An empty field is no better.
  await startField(page).fill("");
  await expect(sheet(page).getByText("Enter a start time.")).toBeVisible();
  await expect(save(page)).toBeDisabled();

  await startField(page).fill("2026-12-27T08:00");
  await expect(startField(page)).not.toHaveAttribute("aria-invalid");
  await expect(save(page)).toBeEnabled();
  expect(await readSessions(page)).toHaveLength(1);
  expect((await readSessions(page))[0]?.startedAt).toBe(
    RUNNING.startedAt.toISOString(),
  );
});

test("the Enter key saves from a field", async ({ page }) => {
  await openEditSheet(page);

  await startField(page).fill("2026-12-27T01:00");
  await startField(page).press("Enter");

  await expect(sheet(page)).toBeHidden();
  await expect(startedRow(page)).toHaveAccessibleName("Started: Sun 1:00 AM");
});

test("saving without a change says nothing and changes nothing", async ({
  page,
}) => {
  await openEditSheet(page);

  await save(page).click();

  await expect(sheet(page)).toBeHidden();
  // Long enough for a toast to have come up, had there been one.
  await page.waitForTimeout(600);
  await expect(page.getByRole("status")).toHaveCount(0);
  expect((await readSessions(page))[0]?.startedAt).toBe(
    RUNNING.startedAt.toISOString(),
  );
});

for (const way of ["Cancel", "Close", "the back button"] as const) {
  test(`leaving with ${way} keeps the fast as it was`, async ({ page }) => {
    await openEditSheet(page);
    await startField(page).fill("2026-12-25T09:00");
    await goalField(page).selectOption("72");

    if (way === "the back button") await page.goBack();
    else await sheet(page).getByRole("button", { name: way }).click();

    await expect(sheet(page)).toBeHidden();
    await expect(startedRow(page)).toHaveAccessibleName("Started: Sun 2:10 AM");
    expect(await readSessions(page)).toEqual([
      {
        id: 1,
        goalHours: 16,
        startedAt: RUNNING.startedAt.toISOString(),
        endedAt: null,
      },
    ]);

    // Nothing of the abandoned change is left in the sheet either.
    await startedRow(page).click();
    await expect(startField(page)).toHaveValue("2026-12-27T02:10");
    await expect(goalField(page)).toHaveValue("16");
  });
}

test("a saved change can be undone to the millisecond", async ({ page }) => {
  await openEditSheet(page);
  await startField(page).fill("2026-12-26T20:10");
  await goalField(page).selectOption("20");
  await save(page).click();
  const toast = page.getByRole("status").filter({ hasText: "Fast updated" });
  await expect(toast).toBeVisible();
  await expect(startedRow(page)).toHaveAccessibleName("Started: Sat 8:10 PM");

  await toast.getByRole("button", { name: "Undo" }).click();

  await expect(startedRow(page)).toHaveAccessibleName("Started: Sun 2:10 AM");
  await expect(toast).toBeHidden();
  expect(await readSessions(page)).toEqual([
    {
      id: 1,
      goalHours: 16,
      startedAt: RUNNING.startedAt.toISOString(),
      endedAt: null,
    },
  ]);
});

test("what another window changed is not written back by fields left alone", async ({
  page,
  context,
}) => {
  await openEditSheet(page);
  await expect(startField(page)).toHaveValue("2026-12-27T02:10");

  // The same fast is corrected in a second window while the sheet is open.
  const other = await context.newPage();
  await patchDates(other);
  await other.goto("./");
  await other.getByRole("button", { name: /^Started: / }).click();
  await sheet(other).getByLabel("Started").fill("2026-12-26T23:00");
  await sheet(other).getByRole("button", { name: "Save" }).click();
  await expect(
    other.getByRole("button", { name: "Started: Sat 11:00 PM" }),
  ).toBeVisible();
  await other.close();

  // The open sheet shows the corrected start, and saving a new goal from it
  // leaves that start alone.
  await expect(startField(page)).toHaveValue("2026-12-26T23:00");
  await expect(sheet(page).getByRole("status")).toHaveText(
    "Fasting for 14h 22m, 1h 38m to go",
  );
  await goalField(page).selectOption("18");
  await save(page).click();

  await expect(startedRow(page)).toHaveAccessibleName("Started: Sat 11:00 PM");
  expect(await readSessions(page)).toEqual([
    {
      id: 1,
      goalHours: 18,
      startedAt: "2026-12-26T22:00:00.000Z",
      endedAt: null,
    },
  ]);
});

test("a field that was typed in keeps what was typed, whatever changes elsewhere", async ({
  page,
  context,
}) => {
  await openEditSheet(page);
  await startField(page).fill("2026-12-27T03:30");

  const other = await context.newPage();
  await patchDates(other);
  await other.goto("./");
  await other.getByRole("button", { name: /^Started: / }).click();
  await sheet(other).getByLabel("Goal").selectOption("20");
  await sheet(other).getByRole("button", { name: "Save" }).click();
  await expect(
    other.getByRole("button", { name: /^Goal: 20 hours/ }),
  ).toBeVisible();
  await other.close();

  // The goal follows the other window, the start stays as typed here.
  await expect(goalField(page)).toHaveValue("20");
  await expect(startField(page)).toHaveValue("2026-12-27T03:30");
  await save(page).click();

  await expect(startedRow(page)).toHaveAccessibleName("Started: Sun 3:30 AM");
  expect(await readSessions(page)).toEqual([
    {
      id: 1,
      goalHours: 20,
      startedAt: "2026-12-27T02:30:00.000Z",
      endedAt: null,
    },
  ]);
});

test("Discard drops the running fast, and Undo brings it back", async ({
  page,
}) => {
  await openEditSheet(page);

  await sheet(page).getByRole("button", { name: "Discard" }).click();

  await expect(sheet(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Start fast" })).toBeVisible();
  const toast = page.getByRole("status").filter({ hasText: "Fast discarded" });
  await expect(toast).toBeVisible();
  expect(await readSessions(page)).toEqual([]);

  await toast.getByRole("button", { name: "Undo" }).click();

  await expect(page.getByRole("button", { name: "Break fast" })).toBeVisible();
  await expect(startedRow(page)).toHaveAccessibleName("Started: Sun 2:10 AM");
  expect(await readSessions(page)).toEqual([
    {
      id: 1,
      goalHours: 16,
      startedAt: RUNNING.startedAt.toISOString(),
      endedAt: null,
    },
  ]);
});

test("a discarded fast cannot come back next to a new one", async ({ page }) => {
  await openEditSheet(page);
  await sheet(page).getByRole("button", { name: "Discard" }).click();
  const toast = page.getByRole("status").filter({ hasText: "Fast discarded" });
  await expect(toast).toBeVisible();
  await page.getByRole("button", { name: "Start fast" }).click();
  await expect(page.getByRole("button", { name: "Break fast" })).toBeVisible();

  await toast.getByRole("button", { name: "Undo" }).click();

  await expect(page.getByText("That can no longer be undone.")).toBeVisible();
  const rows = await readSessions(page);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.startedAt).not.toBe(RUNNING.startedAt.toISOString());
});

for (const size of [
  { width: 360, height: 640 },
  { width: 320, height: 568 },
]) {
  test.describe(`on a ${size.width} by ${size.height} screen`, () => {
    test.use({ viewport: size });

    test("the whole sheet is on screen, error and all", async ({ page }) => {
      await openEditSheet(page);
      await startField(page).fill("2026-12-27T18:30");
      await expect(
        sheet(page).getByText("The start time cannot be in the future."),
      ).toBeVisible();

      for (const part of [
        sheet(page).getByRole("heading", { name: "Edit fast" }),
        startField(page),
        goalField(page),
        sheet(page).getByRole("button", { name: "Discard" }),
        sheet(page).getByRole("button", { name: "Cancel" }),
        save(page),
      ]) {
        await expect(part).toBeInViewport({ ratio: 1 });
      }
      // Nothing pokes out of the sheet sideways.
      const widths = await sheet(page).evaluate((element) => ({
        scroll: element.scrollWidth,
        client: element.clientWidth,
      }));
      expect(widths.scroll).toBe(widths.client);
    });
  });
}
