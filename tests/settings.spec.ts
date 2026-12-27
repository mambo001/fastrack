import { expect, test, type Page } from "@playwright/test";

const LIGHT_GROUND = "rgb(242, 239, 231)";
const DARK_GROUND = "rgb(12, 19, 19)";

const openSettings = async (page: Page) => {
  await page.goto("./#/settings");
  await expect(
    page.getByRole("heading", { level: 1, name: "Settings" }),
  ).toBeVisible();
};
const themes = (page: Page) => page.getByRole("group", { name: "Theme" });
const theme = (page: Page, name: "System" | "Light" | "Dark") =>
  themes(page).getByRole("button", { name });
const ground = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const expectPicked = async (page: Page, name: "System" | "Light" | "Dark") => {
  await expect(theme(page, name)).toHaveAttribute("aria-pressed", "true");
  await expect(themes(page).locator('[aria-pressed="true"]')).toHaveCount(1);
};

test("the theme follows the device until one is picked", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openSettings(page);

  await expectPicked(page, "System");
  expect(await ground(page)).toBe(DARK_GROUND);

  // The device changes its mind while the app is open.
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => ground(page)).toBe(LIGHT_GROUND);
  await expectPicked(page, "System");
});

test("a picked theme applies at once and is kept", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openSettings(page);
  expect(await ground(page)).toBe(LIGHT_GROUND);

  await theme(page, "Dark").click();
  await expectPicked(page, "Dark");
  await expect.poll(() => ground(page)).toBe(DARK_GROUND);

  await page.reload();
  await expectPicked(page, "Dark");
  expect(await ground(page)).toBe(DARK_GROUND);
  // The rest of the app is dark too.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Today" })
    .click();
  await expect(page.getByRole("button", { name: "Start fast" })).toBeVisible();
  expect(await ground(page)).toBe(DARK_GROUND);
});

test("the device's own setting does not override a picked theme", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openSettings(page);

  await theme(page, "Light").click();
  await expectPicked(page, "Light");
  await expect.poll(() => ground(page)).toBe(LIGHT_GROUND);

  // Back to following the device, which is dark.
  await theme(page, "System").click();
  await expectPicked(page, "System");
  await expect.poll(() => ground(page)).toBe(DARK_GROUND);
});

test("says where the fasts are kept", async ({ page }) => {
  await openSettings(page);

  await expect(
    page.getByRole("button", { name: "Export backup Save every fast to a file" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Import backup Add the fasts from a backup file",
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Fasts are kept on this device only"),
  ).toBeVisible();
});

test.describe("on a 320 by 568 screen", () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test("everything is on screen without scrolling sideways", async ({
    page,
  }) => {
    await openSettings(page);

    const sideways = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(sideways).toBe(0);
    for (const name of ["System", "Light", "Dark"] as const) {
      await expect(theme(page, name)).toBeInViewport({ ratio: 1 });
      const box = await theme(page, name).boundingBox();
      // Big enough for a finger.
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(60);
    }
  });
});

test.describe("the colour around the app", () => {
  const barColour = (page: Page) =>
    page.locator('meta[name="theme-color"]').getAttribute("content");
  const pageColour = (page: Page) =>
    page.evaluate(
      () => getComputedStyle(document.documentElement).backgroundColor,
    );
  /** Opens the page with the app's own code held back, as on a slow start. */
  const openWithoutTheApp = async (page: Page) => {
    await page.route("**/assets/*.js", (route) => route.abort());
    await page.goto("./");
    await expect(page.locator("#root")).toBeEmpty();
  };

  test("is dark before the app has loaded when the device is dark", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openWithoutTheApp(page);

    expect(await pageColour(page)).toBe(DARK_GROUND);
    expect(await barColour(page)).toBe("#0C1313");
  });

  for (const picked of [
    { device: "light", theme: "Dark", page: DARK_GROUND, bar: "#0C1313" },
    { device: "dark", theme: "Light", page: LIGHT_GROUND, bar: "#F2EFE7" },
  ] as const) {
    test(`is the picked ${picked.theme} before the app has loaded on a ${picked.device} device`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: picked.device });
      await openSettings(page);
      await theme(page, picked.theme).click();
      await expectPicked(page, picked.theme);

      await openWithoutTheApp(page);

      expect(await pageColour(page)).toBe(picked.page);
      expect(await barColour(page)).toBe(picked.bar);
    });
  }

  test("follows the theme while the app is open", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openSettings(page);
    expect(await barColour(page)).toBe("#F2EFE7");

    await theme(page, "Dark").click();
    await expect.poll(() => barColour(page)).toBe("#0C1313");
    expect(await pageColour(page)).toBe(DARK_GROUND);

    await theme(page, "Light").click();
    await expect.poll(() => barColour(page)).toBe("#F2EFE7");
    expect(await pageColour(page)).toBe(LIGHT_GROUND);
  });
});
