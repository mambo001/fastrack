import { useId, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";

import { rem, useTokens } from "../../theme";
import { Card } from "../../ui";
import { formatWeekday } from "../../../lib/format";
import type { DayOfFasting } from "../../../lib/stats";
import { HOUR_MS } from "../../../lib/time";
import { useSize } from "../../../lib/use-size";
import { axisTicks, axisTop, describeDay } from "../../../lib/week";

const PLOT_HEIGHT = 144;
// A bar never gets wider than this, however much room its column has.
const WIDEST_BAR = 24;
// The shortest bar there is, so that even a short fast leaves a mark.
const SHORTEST_BAR = 2;

interface WeekChartProps {
  /** One entry a day, today last. */
  days: readonly DayOfFasting[];
  /** The goal that applies on a day without a fast of its own. */
  goalHours: number;
}

/**
 * Hours fasted on each of the last days, as bars against the goal.
 *
 * The drawing is for the eye. Each day is also a button as wide as its
 * column: it says the day's figures to a screen reader, and a tap or the
 * pointer on it spells them out under the chart.
 */
export function WeekChart({ days, goalHours }: WeekChartProps) {
  const t = useTokens();
  const headingId = useId();
  const clipId = useId();
  const [plotRef, size] = useSize<HTMLDivElement>();
  const [picked, setPicked] = useState<number | null>(null);
  const [pointed, setPointed] = useState<number | null>(null);

  const today = days.length - 1;
  let latestWithFast = today;
  for (let index = days.length - 1; index >= 0; index--) {
    if (days[index]?.kind !== "none") {
      latestWithFast = index;
      break;
    }
  }
  // The day spelled out under the chart: the one under the pointer, else the
  // one tapped last, else the latest day that has something to say.
  const shown = pointed ?? picked ?? latestWithFast;

  const goals = days.map((day) => day.goalHours ?? goalHours);
  const top = axisTop([...days.map((day) => day.ms / HOUR_MS), ...goals]);
  const ticks = axisTicks(top);
  const y = (hours: number) => PLOT_HEIGHT - (hours / top) * PLOT_HEIGHT;

  const width = size?.width ?? 0;
  const column = days.length > 0 ? width / days.length : 0;
  const barWidth = Math.min(WIDEST_BAR, column * 0.6);

  const bars = days.flatMap((day, index) => {
    if (day.kind === "none") return [];
    const height = Math.max(
      SHORTEST_BAR,
      (day.ms / HOUR_MS / top) * PLOT_HEIGHT,
    );
    const left = column * index + (column - barWidth) / 2;
    return [
      {
        index,
        running: day.kind === "running",
        path: barPath(left, PLOT_HEIGHT, barWidth, height),
      },
    ];
  });
  const goalLine = goalPath(goals.map(y), column);

  const sameGoal = goals.every((goal) => goal === goals[0]);
  const anyRunning = days.some((day) => day.kind === "running");
  const words = days[shown] ? describeDay(days[shown], shown === today) : null;
  const tickLabel = (hours: number) => (hours === 0 ? "0" : `${hours}h`);

  return (
    <Card sx={{ padding: "16px 16px 14px" }}>
      <section aria-labelledby={headingId}>
        <Box
          component="h2"
          id={headingId}
          sx={{
            margin: 0,
            fontSize: rem(16),
            lineHeight: rem(24),
            fontWeight: 500,
          }}
        >
          Last {days.length} days
        </Box>

        <Box
          sx={{
            marginTop: "4px",
            display: "flex",
            flexWrap: "wrap",
            gap: "4px 14px",
            fontSize: rem(12),
            lineHeight: rem(16),
            color: t.ink2,
          }}
        >
          <Key swatch={<Swatch color={t.primary} />} label="Finished" />
          {anyRunning && (
            <Key swatch={<Swatch color={t.barSoFar} />} label="Today so far" />
          )}
          <Key
            swatch={
              <span
                style={{ width: 16, borderTop: `1.5px dashed ${t.ink2}` }}
              />
            }
            label={sameGoal ? `Goal ${goals[0]}h` : "Goal"}
          />
        </Box>

        <Box
          sx={{
            marginTop: "18px",
            display: "flex",
            gap: "8px",
            fontSize: rem(12),
            lineHeight: rem(16),
            color: t.ink2,
          }}
        >
          <Box
            aria-hidden="true"
            sx={{
              position: "relative",
              flex: "none",
              // Wide enough for the longest label, "120h" included.
              width: `${Math.max(...ticks.map((tick) => tickLabel(tick).length)) * 0.62 + 0.3}em`,
              height: PLOT_HEIGHT,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {ticks.map((hours) => (
              <span
                key={hours}
                style={{
                  position: "absolute",
                  right: 0,
                  top: y(hours),
                  transform: "translateY(-50%)",
                }}
              >
                {tickLabel(hours)}
              </span>
            ))}
          </Box>

          <Box ref={plotRef} sx={{ position: "relative", flex: 1, minWidth: 0 }}>
            <svg
              width={width}
              height={PLOT_HEIGHT + 1}
              aria-hidden="true"
              focusable="false"
              style={{ display: "block", overflow: "visible" }}
            >
              {ticks
                .filter((hours) => hours > 0)
                .map((hours) => (
                  <line
                    key={hours}
                    x1={0}
                    x2={width}
                    y1={y(hours) + 0.5}
                    y2={y(hours) + 0.5}
                    stroke={t.line}
                    strokeWidth={1}
                    shapeRendering="crispEdges"
                  />
                ))}

              {bars.map((bar) => (
                <path
                  key={bar.index}
                  d={bar.path}
                  fill={bar.running ? t.barSoFar : t.primary}
                  stroke={bar.index === shown ? t.ink : "none"}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  // The outline goes around the bar, not over its edge.
                  paintOrder="stroke"
                />
              ))}

              {/* The goal, day by day, across the full width and over the
                  bars. On a bar the dashes take the colour that text on the
                  accent has, or they would be lost against it. */}
              {width > 0 && (
                <>
                  <clipPath id={clipId}>
                    {bars.map((bar) => (
                      <path key={bar.index} d={bar.path} />
                    ))}
                  </clipPath>
                  <path
                    d={goalLine}
                    fill="none"
                    stroke={t.ink2}
                    strokeWidth={1.5}
                    strokeDasharray="6 4"
                  />
                  <path
                    d={goalLine}
                    fill="none"
                    stroke={t.onPrimary}
                    strokeWidth={1.5}
                    strokeDasharray="6 4"
                    clipPath={`url(#${clipId})`}
                  />
                </>
              )}

              <line
                x1={0}
                x2={width}
                y1={PLOT_HEIGHT + 0.5}
                y2={PLOT_HEIGHT + 0.5}
                stroke={t.chartBaseline}
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
            </svg>

            <Box
              aria-hidden="true"
              sx={{ display: "flex", marginTop: "8px", color: t.ink2 }}
            >
              {days.map((day, index) => (
                <Box
                  key={day.day.getTime()}
                  component="span"
                  sx={{ flex: 1, display: "flex", justifyContent: "center" }}
                >
                  <Box
                    component="span"
                    sx={{
                      padding: "2px 6px",
                      borderRadius: "10px",
                      bgcolor: index === shown ? t.tint : "transparent",
                      color: index === shown || index === today ? t.ink : t.ink2,
                      fontWeight: index === today ? 700 : 400,
                    }}
                  >
                    {formatWeekday(day.day)}
                  </Box>
                </Box>
              ))}
            </Box>

            <Box
              role="group"
              aria-label="Hours fasted, day by day"
              onPointerLeave={() => setPointed(null)}
              sx={{ position: "absolute", inset: "-6px 0", display: "flex" }}
            >
              {days.map((day, index) => {
                const { figure, rest } = describeDay(day, index === today);
                return (
                  <Box
                    key={day.day.getTime()}
                    component="button"
                    type="button"
                    aria-label={`${figure ?? ""}${rest}`}
                    aria-pressed={index === shown}
                    onClick={() => setPicked(index)}
                    onFocus={() => setPicked(index)}
                    onPointerEnter={(event) => {
                      // A finger has no hovering; its tap picks the day.
                      if (event.pointerType === "mouse") setPointed(index);
                    }}
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      padding: 0,
                      border: 0,
                      borderRadius: "8px",
                      background: "transparent",
                      cursor: "pointer",
                      "&:focus-visible": {
                        outline: `2px solid ${t.primary}`,
                        outlineOffset: -2,
                      },
                    }}
                  />
                );
              })}
            </Box>
          </Box>
        </Box>

        <Box
          component="p"
          sx={{
            margin: "12px 0 0",
            minHeight: rem(20),
            fontSize: rem(14),
            lineHeight: rem(20),
            color: t.ink2,
          }}
        >
          {words?.figure && (
            <Box component="strong" sx={{ fontWeight: 500, color: t.ink }}>
              {words.figure}
            </Box>
          )}
          {words?.rest}
        </Box>
      </section>
    </Card>
  );
}

/** A bar that stands on the baseline with a flat foot and a rounded top. */
function barPath(left: number, foot: number, width: number, height: number) {
  const radius = Math.min(4, width / 2, height);
  const right = left + width;
  const topEdge = foot - height;
  return [
    `M${left},${foot}`,
    `V${topEdge + radius}`,
    `Q${left},${topEdge} ${left + radius},${topEdge}`,
    `H${right - radius}`,
    `Q${right},${topEdge} ${right},${topEdge + radius}`,
    `V${foot}`,
    "Z",
  ].join(" ");
}

/**
 * A level line across each column. Columns in a row with the same goal share
 * one stroke, so the dashes run on evenly; where the goal changed, the line
 * breaks off and carries on at the new height.
 */
function goalPath(levels: readonly number[], column: number) {
  const strokes: string[] = [];
  let from = 0;
  for (let index = 1; index <= levels.length; index++) {
    if (index < levels.length && levels[index] === levels[from]) continue;
    strokes.push(`M${column * from},${levels[from]} H${column * index}`);
    from = index;
  }
  return strokes.join(" ");
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      style={{ width: 10, height: 10, borderRadius: 2, background: color }}
    />
  );
}

function Key({ swatch, label }: { swatch: ReactNode; label: string }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
      {swatch}
      {label}
    </span>
  );
}
