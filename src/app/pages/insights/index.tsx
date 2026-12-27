import Box from "@mui/material/Box";

import { useFastContext } from "../../context";
import { Page } from "../../shell/page";
import { rem, useTokens } from "../../theme";
import { Card } from "../../ui";
import { formatDate, formatDay, formatSpan } from "../../../lib/format";
import {
  bestStreak,
  currentStreak,
  lastDays,
  longestFast,
  recentSummary,
  type Streak,
} from "../../../lib/stats";
import { useNow } from "../../../lib/time";
import { WeekChart } from "./week-chart";

const NONE = "None yet";
const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);

/** What the stored fasts add up to. */
export function Insights() {
  const { isLoading, sessions, activeSession, goalHours } = useFastContext();
  const now = useNow(30_000);

  // Figures drawn before the fasts are known would all be wrong for a moment.
  if (isLoading) return <Page title="Insights">{null}</Page>;

  const recent = recentSummary(sessions, now);
  const longest = longestFast(sessions);
  const best = bestStreak(sessions, now);

  return (
    <Page title="Insights">
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          padding: "12px 0 24px",
        }}
      >
        <StreakCard streak={currentStreak(sessions, now)} />
        <WeekChart
          days={lastDays(sessions, now)}
          goalHours={activeSession?.goalHours ?? goalHours}
        />
        <Box
          component="dl"
          sx={{
            margin: 0,
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: "12px",
          }}
        >
          <Tile
            label="Average fast"
            value={
              recent.averageMs === null ? NONE : formatSpan(recent.averageMs)
            }
            note="Last 30 days"
          />
          <Tile
            label="Goal reached"
            value={
              recent.fasts === 0 ? NONE : `${recent.reached} of ${recent.fasts}`
            }
            note="Last 30 days"
          />
          <Tile
            label="Longest fast"
            value={longest ? formatSpan(longest.ms) : NONE}
            note={longest ? formatDate(longest.endedAt) : "Of all time"}
          />
          <Tile
            label="Best streak"
            value={best.days === 0 ? NONE : days(best.days)}
            note={
              best.endedOn === null
                ? "Of all time"
                : best.current
                  ? "Still going"
                  : `Ended ${formatDate(best.endedOn)}`
            }
          />
        </Box>
      </Box>
    </Page>
  );
}

function StreakCard({ streak }: { streak: Streak }) {
  const t = useTokens();
  let note: string;
  if (streak.since === null) {
    note = "A day with the goal reached starts one.";
  } else if (streak.days === 1) {
    note = `Goal reached on ${formatDay(streak.since)}`;
  } else {
    note = `Goal reached every day since ${formatDay(streak.since)}`;
  }

  return (
    <Card sx={{ padding: "16px 20px" }}>
      <Box
        component="h2"
        sx={{
          margin: 0,
          fontSize: rem(14),
          lineHeight: rem(20),
          fontWeight: 400,
          color: t.ink2,
        }}
      >
        Current streak
      </Box>
      <Box
        component="p"
        sx={{ margin: 0, display: "flex", alignItems: "baseline", gap: "8px" }}
      >
        <Box
          component="span"
          sx={{ fontSize: rem(52), lineHeight: rem(60), fontWeight: 400 }}
        >
          {streak.days}
        </Box>
        <Box
          component="span"
          sx={{ fontSize: rem(18), lineHeight: rem(24), fontWeight: 500 }}
        >
          {streak.days === 1 ? "day" : "days"}
        </Box>
      </Box>
      <Box
        component="p"
        sx={{
          margin: 0,
          fontSize: rem(13),
          lineHeight: rem(18),
          color: t.ink2,
        }}
      >
        {note}
      </Box>
    </Card>
  );
}

interface TileProps {
  label: string;
  value: string;
  /** What the figure covers, or when it was. */
  note: string;
}

function Tile({ label, value, note }: TileProps) {
  const t = useTokens();
  return (
    <Card
      sx={{
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        gap: "2px",
      }}
    >
      <Box
        component="dt"
        sx={{ fontSize: rem(13), lineHeight: rem(18), color: t.ink2 }}
      >
        {label}
      </Box>
      <Box
        component="dd"
        sx={{
          margin: 0,
          fontSize: rem(22),
          lineHeight: rem(28),
          fontWeight: 500,
        }}
      >
        {value}
      </Box>
      <Box
        component="dd"
        sx={{ margin: 0, fontSize: rem(12), lineHeight: rem(16), color: t.ink2 }}
      >
        {note}
      </Box>
    </Card>
  );
}
