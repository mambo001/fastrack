import { createTheme, useTheme } from "@mui/material/styles";

/** The colours of one scheme. Screens take them from useTokens(). */
export interface Tokens {
  /** The page behind everything. */
  ground: string;
  /** Cards, sheets and the navigation bar. */
  surface: string;
  /** The outline of a card; the card's own colour where that sets it apart. */
  cardLine: string;
  /** Main text. */
  ink: string;
  /** Labels and other secondary text. */
  ink2: string;
  /** Hairlines between rows and around the navigation bar. */
  line: string;
  /** Borders of fields and of marks that are not filled in. */
  field: string;
  /** The one accent: progress, the main action, what is selected. */
  primary: string;
  /** Text on the accent. */
  onPrimary: string;
  /** The unfilled part of the progress ring. */
  track: string;
  /** A light wash of the accent, behind what is selected. */
  tint: string;
  /** What a row of choices is set into. */
  trough: string;
  /** The raised choice in a row of choices. */
  thumb: string;
  /** Destructive actions and what is wrong with a field. */
  danger: string;
  /** What dims the screen under a sheet. */
  scrim: string;
  sheetShadow: string;
  toast: string;
  onToast: string;
  toastAction: string;
  /** A chart bar for a fast that is still running. */
  barSoFar: string;
  /** The line a chart's bars stand on. */
  chartBaseline: string;
}

/** `top` painted over `bottom` at the given opacity, as a plain colour. */
function mix(top: string, bottom: string, opacity: number): string {
  const channels = (hex: string) =>
    [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  const under = channels(bottom);
  return (
    "#" +
    channels(top)
      .map((value, index) =>
        Math.round(value * opacity + (under[index] ?? 0) * (1 - opacity))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

const light: Tokens = {
  ground: "#FFFFFF",
  surface: "#FFFFFF",
  // Cards are as white as the page, so a hairline has to mark them.
  cardLine: "#E8E6E0",
  ink: "#1D1C1A",
  ink2: "#5B5A55",
  line: "#E8E6E0",
  field: "#8A8880",
  primary: "#006A71",
  onPrimary: "#FFFFFF",
  track: "#E0EDEE",
  tint: "#E0EDEE",
  trough: "#E0EDEE",
  thumb: "#FFFFFF",
  danger: "#B3403F",
  scrim: "rgba(18, 22, 22, 0.52)",
  sheetShadow: "0 -8px 32px rgba(18, 22, 22, 0.18)",
  toast: "#262B2B",
  onToast: "#F1F4F3",
  toastAction: "#9ACBD0",
  // Light enough to read as "not finished", dark enough to stand out from
  // the card: 2.3 to 1 against white.
  barSoFar: mix("#006A71", "#FFFFFF", 0.5),
  chartBaseline: mix("#5B5A55", "#FFFFFF", 0.5),
};

const dark: Tokens = {
  ground: "#0C1313",
  surface: "#172222",
  cardLine: "#172222",
  ink: "#E7EDEB",
  ink2: "#A3B1AE",
  line: "#2A3B39",
  field: "#73827F",
  primary: "#9EC8B9",
  onPrimary: "#08211E",
  track: "#23302E",
  tint: "#2D3D3A",
  trough: "#0C1313",
  thumb: "#2D3D3A",
  danger: "#F0A3A4",
  scrim: "rgba(0, 0, 0, 0.62)",
  sheetShadow: "0 -8px 32px rgba(0, 0, 0, 0.5)",
  toast: "#E7EDEB",
  onToast: "#141A19",
  toastAction: "#00565C",
  barSoFar: mix("#9EC8B9", "#172222", 0.4),
  chartBaseline: mix("#A3B1AE", "#172222", 0.5),
};

export const TOKENS = { light, dark } as const;

/** The colours of the scheme that is showing now. */
export function useTokens(): Tokens {
  return TOKENS[useTheme().palette.mode];
}

/** A size in pixels as rem, so that text follows the reader's font size. */
export const rem = (px: number) => `${px / 16}rem`;

// What the library's own parts (ripples, focus, the sheet and its scrim) pick
// their colours from.
const paletteFor = (tokens: Tokens) => ({
  primary: { main: tokens.primary, contrastText: tokens.onPrimary },
  error: { main: tokens.danger },
  background: { default: tokens.ground, paper: tokens.surface },
  text: { primary: tokens.ink, secondary: tokens.ink2 },
  divider: tokens.line,
});

export const appTheme = createTheme({
  colorSchemes: {
    light: { palette: paletteFor(light) },
    dark: { palette: paletteFor(dark) },
  },
  typography: {
    fontFamily: "Roboto, 'Helvetica Neue', Arial, sans-serif",
    button: { textTransform: "none" },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: (theme) => ({
        "a, button, input, select": {
          WebkitTapHighlightColor: "transparent",
        },
        // Keyboard focus is shown the same way everywhere.
        "a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible":
          {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: 2,
          },
      }),
    },
  },
});
