import type { ReactNode } from "react";

// Drawn on a 24 by 24 grid with a round 2px line, like the navigation icons.
const PATHS = {
  today: <circle cx="12" cy="12" r="8" />,
  history: (
    <>
      <path d="M9 7h11M9 12h11M9 17h11" />
      <path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01" />
    </>
  ),
  insights: <path d="M5 20V11M12 20V4M19 20v-6" />,
  settings: (
    <>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="2.5" />
      <circle cx="8" cy="17" r="2.5" />
    </>
  ),
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4z" />,
  chevronRight: <path d="M9 6l6 6-6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  arrow: <path d="M4 12h15M13 6l6 6-6 6" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  exportFile: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  importFile: <path d="M12 16V5M7 9l5-5 5 5M5 20h14" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  /** Colour of the line; the surrounding text colour when left out. */
  color?: string;
}

/** A decorative icon. Whatever it stands for is said in text next to it. */
export function Icon({ name, size = 24, strokeWidth = 2, color }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color ?? "currentColor"}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flex: "none" }}
    >
      {PATHS[name]}
    </svg>
  );
}
