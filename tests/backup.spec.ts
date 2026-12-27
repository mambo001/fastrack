import fs from "node:fs";

import { expect, test, type Page } from "@playwright/test";

import {
  finished,
  HOUR,
  openAppWith,
  readSessions,
  running,
  type StoredRow,
} from "./support/db";

const openSettings = async (page: Page) => {
  await page.goto("./#/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
};

/** Makes the browser an empty device again, then opens Settings. */
const wipeAndOpenSettings = async (page: Page) => {
  // No app code runs on the manifest, so nothing holds the database open.
  await page.goto("./manifest.json");
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase("Sessions");
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      }),
  );
  await openSettings(page);
};

const withoutIds = (rows: StoredRow[]) =>
  rows
    .map(({ goalHours, startedAt, endedAt }) => ({ goalHours, startedAt, endedAt }))
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));

test("a backup restores every fast on an empty device, and only once", async ({
  page,
}) => {
  await openAppWith(page, [
    finished(72, 17, 16),
    finished(30, 20, 18),
    running(2, 20),
  ]);
  const original = await readSessions(page);
  await openSettings(page);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Export backup/ }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^fastrack-backup-\d{4}-\d{2}-\d{2}\.json$/,
  );
  const backupFile = await download.path();
  expect(JSON.parse(fs.readFileSync(backupFile, "utf8")).sessions).toEqual(
    withoutIds(original),
  );

  await wipeAndOpenSettings(page);
  await page.locator('input[type="file"]').setInputFiles(backupFile);
  await expect(page.getByText("Imported 3 fasts.")).toBeVisible();
  expect(withoutIds(await readSessions(page))).toEqual(withoutIds(original));

  // Importing the same file again must not duplicate anything.
  await page.locator('input[type="file"]').setInputFiles(backupFile);
  await expect(page.getByText("Nothing new to import.")).toBeVisible();
  expect(await readSessions(page)).toHaveLength(3);
});

test("a CSV exported by the old app can be imported", async ({ page }) => {
  // The old export wrote dates with Date.toString() and dropped milliseconds.
  const start = new Date(Math.floor((Date.now() - 40 * HOUR) / 1000) * 1000);
  const end = new Date(start.getTime() + 17 * HOUR);
  const csv = [
    "window,startedAt,endedAt,isArchived,id",
    `16,${start.toString()},${end.toString()},false,1`,
  ].join("\n");

  await page.goto("./");
  await openSettings(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: "fastrack-sessions-2026-03-12.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });

  await expect(page.getByText("Imported 1 fast.")).toBeVisible();
  expect(withoutIds(await readSessions(page))).toEqual([
    {
      goalHours: 16,
      startedAt: start.toISOString(),
      endedAt: end.toISOString(),
    },
  ]);
});

test("a file that is not a backup is refused with a reason", async ({
  page,
}) => {
  await openAppWith(page, [finished(24, 16)]);
  await openSettings(page);

  await page.locator('input[type="file"]').setInputFiles({
    name: "notes.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"hello":"world"}'),
  });

  await expect(
    page.getByText("This file is not a fastrack backup."),
  ).toBeVisible();
  expect(await readSessions(page)).toHaveLength(1);
});
