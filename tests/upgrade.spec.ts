import { expect, test } from "@playwright/test";

import { HOUR, readSessions } from "./support/db";
import { type LegacySession, seedLegacyDatabase } from "./support/legacy-db";
import { historyRows } from "./support/history";
import { openTab } from "./support/nav";

test("a version 2 database is upgraded without losing a row", async ({
  page,
}) => {
  const now = Date.now();
  const iso = (hoursAgo: number) => new Date(now - hoursAgo * HOUR).toISOString();
  const legacy: LegacySession[] = [
    // Written by version 1, before rows had an isArchived field. Version 2
    // never listed these, because it only listed rows where it was false.
    { window: "16", startedAt: iso(120), endedAt: iso(103) },
    { window: "16", startedAt: iso(80), endedAt: iso(62), isArchived: false },
    // Deleted in the old app, which only hid the row.
    { window: "18", startedAt: iso(50), endedAt: iso(30), isArchived: true },
    { window: "20", startedAt: iso(2), endedAt: null, isArchived: false },
  ];

  // A page on the app's origin that does not start the app.
  await page.goto("./manifest.json");
  await seedLegacyDatabase(page, legacy);

  await page.goto("./");
  // The fast that was running is still running.
  await expect(page.getByRole("button", { name: "Break fast" })).toBeVisible();

  const rows = await readSessions(page);
  expect(rows.map((row) => row.goalHours)).toEqual([16, 16, 18, 20]);
  expect(rows.map((row) => row.startedAt)).toEqual(
    legacy.map((row) => row.startedAt),
  );
  expect(rows.map((row) => row.endedAt)).toEqual(
    legacy.map((row) => row.endedAt),
  );
  for (const row of rows) {
    expect(row).not.toHaveProperty("window");
    expect(row).not.toHaveProperty("isArchived");
  }

  // The rows the old app had hidden are listed again rather than lost.
  await openTab(page, "History");
  await expect(historyRows(page)).toHaveCount(4);
});
