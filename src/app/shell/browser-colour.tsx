import { useEffect } from "react";

import { useTokens } from "../theme";

/**
 * Keeps what the browser draws around the app in the app's ground colour:
 * the status bar of an installed app, and the strip that shows when a page
 * is pulled past its end. index.html sets both once before the app loads;
 * from then on this follows the theme.
 */
export function BrowserColour() {
  const { ground } = useTokens();

  useEffect(() => {
    document.documentElement.style.backgroundColor = ground;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", ground);
  }, [ground]);

  return null;
}
