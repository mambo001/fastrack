import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 4173);
const baseURL = `http://localhost:${port}/fastrack/`;

export default defineConfig({
  testDir: "tests",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    ...devices["Pixel 7"],
    baseURL,
    // Specs that exercise caching opt back in with
    // test.use({ serviceWorkers: "allow" }).
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
  // Tests run against the production build, the same files that get deployed.
  webServer: {
    command: `bun run build && bun run preview --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
