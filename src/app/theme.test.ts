import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { TOKENS } from "./theme";

const root = join(import.meta.dir, "../..");
const read = (file: string) => readFileSync(join(root, file), "utf8");

// The ground colour is written out in two files that cannot import it.
describe("the ground colour outside the app's own code", () => {
  test("index.html paints the page in it before the app loads", () => {
    const html = read("index.html");
    expect(html).toContain(`dark ? "${TOKENS.dark.ground}" : "${TOKENS.light.ground}"`);
    expect(html).toContain(
      `<meta name="theme-color" content="${TOKENS.light.ground}" />`,
    );
  });

  test("the manifest uses the light one for the splash screen and the bar", () => {
    const manifest = JSON.parse(read("public/manifest.json")) as {
      background_color: string;
      theme_color: string;
    };
    expect(manifest.background_color).toBe(TOKENS.light.ground);
    expect(manifest.theme_color).toBe(TOKENS.light.ground);
  });
});
