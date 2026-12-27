import type { ReactNode } from "react";
import CircularProgress, {
  type CircularProgressProps,
} from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import { formatDistance } from "date-fns";

import { useFastContext } from "../../context";
import { formatDuration, HOUR_MS, useNow } from "../../../lib/time";
import type { Session } from "../../../types";

export function CircularWithValueLabel() {
  const { activeSession, sessions } = useFastContext();
  // A running fast counts seconds. The idle label only says things like
  // "about 3 hours", so it can refresh far less often.
  const now = useNow(activeSession ? 1000 : 30_000);

  if (!activeSession) {
    return (
      <CircularProgressWithLabel
        value={0}
        label={<ProgressBarInactiveSessionLabel sessions={sessions} now={now} />}
      />
    );
  }

  const goalMs = activeSession.goalHours * HOUR_MS;
  const remainingMs =
    activeSession.startedAt.getTime() + goalMs - now.getTime();
  const hasElapsed = remainingMs <= 0;
  const remainingPercent =
    goalMs > 0 ? Math.floor((remainingMs / goalMs) * 100) : 0;

  return (
    <CircularProgressWithLabel
      value={hasElapsed ? 100 : Math.min(100, Math.max(0, 100 - remainingPercent))}
      label={
        hasElapsed ? (
          <Countup elapsedMs={-remainingMs} />
        ) : (
          <Countdown remainingMs={remainingMs} percent={remainingPercent} />
        )
      }
    />
  );
}

type CircularProgressWithLabelProps = CircularProgressProps & {
  value: number;
  label: ReactNode;
};

function CircularProgressWithLabel({
  value,
  label,
  ...props
}: CircularProgressWithLabelProps) {
  return (
    <Box
      sx={{
        flex: 1,
        position: "relative",
        display: "inline-flex",
      }}
    >
      <CircularProgress
        {...props}
        variant="determinate"
        size={350}
        value={value}
        enableTrackSlot
      />
      <Box
        sx={{
          top: 0,
          left: 0,
          bottom: 0,
          right: 0,
          position: "absolute",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {label}
      </Box>
    </Box>
  );
}

function Countdown({
  remainingMs,
  percent,
}: {
  remainingMs: number;
  percent: number;
}) {
  return (
    <Stack alignItems={"center"}>
      <Typography variant="body1" sx={{ color: "text.secondary" }}>
        Remaining ({percent}%)
      </Typography>
      <Typography variant="h5">{formatDuration(remainingMs)}</Typography>
    </Stack>
  );
}

function Countup({ elapsedMs }: { elapsedMs: number }) {
  return (
    <Stack alignItems={"center"}>
      <Typography variant="body1" sx={{ color: "success.main" }}>
        Goal reached!
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        Extra time
      </Typography>
      <Typography variant="h5">{formatDuration(elapsedMs)}</Typography>
    </Stack>
  );
}

/** When the most recent fast ended, whatever order they were logged in. */
function lastEnded(sessions: readonly Session[]): Date | null {
  let latest: Date | null = null;
  for (const { endedAt } of sessions) {
    if (endedAt && (!latest || endedAt > latest)) latest = endedAt;
  }
  return latest;
}

function ProgressBarInactiveSessionLabel({
  sessions,
  now,
}: {
  sessions: readonly Session[];
  now: Date;
}) {
  const endedAt = lastEnded(sessions);

  if (!endedAt) {
    return (
      <Typography
        variant="body1"
        sx={{
          color: "text.secondary",
          maxWidth: 250,
          textAlign: "center",
        }}
      >
        Click <strong>Start Fasting</strong> to begin your first fast!
      </Typography>
    );
  }
  return (
    <Stack gap={1}>
      <Typography
        variant="body2"
        sx={{
          color: "text.secondary",
          maxWidth: 250,
          textAlign: "center",
        }}
      >
        Time since last fast
      </Typography>
      <Typography
        variant="h6"
        sx={{
          maxWidth: 250,
          textAlign: "center",
        }}
      >
        {formatDistance(now, endedAt)}
      </Typography>
    </Stack>
  );
}
