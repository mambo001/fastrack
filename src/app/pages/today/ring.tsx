import type { ReactNode } from "react";

import { useTokens } from "../../theme";

interface RingProps {
  /** Outer size in pixels. */
  diameter: number;
  /** How much of the ring is filled, from 0 to 1. */
  fraction: number;
  /** What the ring shows, for someone who cannot see it. */
  label: string;
  /** What stands in the middle. */
  children: ReactNode;
}

/** Progress as an arc that fills clockwise from the top. */
export function Ring({ diameter, fraction, label, children }: RingProps) {
  const t = useTokens();
  const stroke = diameter >= 260 ? 14 : 12;
  const radius = (diameter - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = Math.min(1, Math.max(0, fraction));
  const centre = diameter / 2;

  return (
    <div style={{ position: "relative", width: diameter, height: diameter }}>
      <svg
        width={diameter}
        height={diameter}
        viewBox={`0 0 ${diameter} ${diameter}`}
        role="img"
        aria-label={label}
        style={{ display: "block", transform: "rotate(-90deg)" }}
      >
        <circle
          cx={centre}
          cy={centre}
          r={radius}
          fill="none"
          stroke={t.track}
          strokeWidth={stroke}
        />
        {filled > 0 && (
          <circle
            cx={centre}
            cy={centre}
            r={radius}
            fill="none"
            stroke={t.primary}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference * filled} ${circumference}`}
          />
        )}
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: diameter >= 260 ? 4 : 2,
          // Keeps the text inside the ring.
          padding: stroke + 16,
          textAlign: "center",
        }}
      >
        {children}
      </div>
    </div>
  );
}
