import { expect, test as base } from "@playwright/test";

import { type DeployServer, startDeployServer } from "./support/deploy-server";
import { seedLegacyDatabase } from "./support/legacy-db";

// These tests are about caching, so the service worker is allowed here and
// each test talks to its own server that can swap what is "deployed".
const test = base.extend<{ server: DeployServer }>({
  server: async ({}, use) => {
    const server = await startDeployServer();
    await use(server);
    await server.close();
  },
});

test.use({ serviceWorkers: "allow" });

const serviceWorkerReady = () =>
  navigator.serviceWorker.ready.then(() => undefined);

test("an install stuck on the old service worker repairs itself and keeps its data", async ({
  page,
  server,
}) => {
  server.deploy = "legacy";
  await page.goto(server.url);
  await page.evaluate(serviceWorkerReady);
  await seedLegacyDatabase(page, [
    {
      window: "16",
      startedAt: new Date(Date.now() - 3_600_000).toISOString(),
      endedAt: null,
      isArchived: false,
    },
  ]);
  expect(await page.evaluate(() => caches.has("fastrack-v1"))).toBe(true);

  // A new version is deployed and the person simply opens the app again.
  server.deploy = "current";
  await page.reload();

  // The fast that was running is still there, so the stored data survived.
  await expect(page.getByRole("button", { name: "Break Fast" })).toBeVisible({
    timeout: 20_000,
  });
  expect(await page.evaluate(() => caches.has("fastrack-v1"))).toBe(false);
});

test("the app opens with no network after one visit", async ({
  page,
  server,
}) => {
  await page.goto(server.url);
  await expect(
    page.getByRole("button", { name: "Start Fasting" }),
  ).toBeVisible();
  await page.evaluate(serviceWorkerReady);

  server.deploy = "offline";
  await page.reload();

  await expect(
    page.getByRole("button", { name: "Start Fasting" }),
  ).toBeVisible();
});

test("a later deploy replaces the running version without a manual refresh", async ({
  page,
  server,
}) => {
  await page.goto(server.url);
  await expect(
    page.getByRole("button", { name: "Start Fasting" }),
  ).toBeVisible();
  await page.evaluate(serviceWorkerReady);

  server.deploy = "next";
  // Opening the app again is what makes the browser look for a new version.
  await page.reload();

  await expect(page.locator('meta[name="deploy"]')).toHaveAttribute(
    "content",
    "next",
    { timeout: 20_000 },
  );
  await expect(
    page.getByRole("button", { name: "Start Fasting" }),
  ).toBeVisible();
});
