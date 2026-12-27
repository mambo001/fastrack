import { useId } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";

import { useFastContext } from "../../context";
import { Icon } from "../../shell/icons";
import { Page, SHORT } from "../../shell/page";
import { useSheet } from "../../shell/sheet";
import { rem, useTokens } from "../../theme";
import { Card, insetFocusRing, visuallyHidden } from "../../ui";
import {
  formatDay,
  formatMoment,
  formatMonth,
  formatSpan,
  formatTime,
} from "../../../lib/format";
import { byMonth, type MonthOfFasts } from "../../../lib/history";
import { durationMs, reachedGoal } from "../../../lib/session";
import { HOUR_MS, useNow } from "../../../lib/time";
import type { Session } from "../../../types";

/** Every fast, newest first. A tap on one opens it for changes. */
export function History() {
  const { isLoading, sessions } = useFastContext();
  const now = useNow(30_000);

  // Until the fasts are known, saying there are none would be a guess.
  if (isLoading) return <Page title="History">{null}</Page>;

  if (sessions.length === 0) {
    return (
      <Page title="History">
        <NothingYet />
      </Page>
    );
  }

  return (
    <Page title="History">
      <Box sx={{ paddingBottom: "24px" }}>
        {byMonth(sessions, now).map(({ month, fasts }) => (
          <Month key={month.getTime()} month={month} fasts={fasts} now={now} />
        ))}
      </Box>
    </Page>
  );
}

function NothingYet() {
  const t = useTokens();
  return (
    <Box
      sx={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "4px",
        paddingBottom: "48px",
        textAlign: "center",
      }}
    >
      <Box
        component="p"
        sx={{
          margin: 0,
          fontSize: rem(18),
          lineHeight: rem(26),
          fontWeight: 500,
        }}
      >
        No fasts yet
      </Box>
      <Box
        component="p"
        sx={{
          margin: 0,
          maxWidth: 260,
          fontSize: rem(14),
          lineHeight: rem(20),
          color: t.ink2,
        }}
      >
        Every fast you start is listed here. Tap one to correct its times.
      </Box>
    </Box>
  );
}

function Month({ month, fasts, now }: MonthOfFasts & { now: Date }) {
  const t = useTokens();
  const headingId = useId();

  return (
    <Box component="section" aria-labelledby={headingId}>
      <Box
        component="h2"
        id={headingId}
        sx={{
          margin: "12px 4px 8px",
          fontSize: rem(13),
          lineHeight: rem(16),
          fontWeight: 500,
          letterSpacing: "0.3px",
          color: t.ink2,
          [SHORT]: { marginTop: "8px" },
        }}
      >
        {formatMonth(month)}
      </Box>
      <Card>
        <Box
          component="ul"
          // Without bullets some screen readers stop calling it a list.
          role="list"
          sx={{ listStyle: "none", margin: 0, padding: 0 }}
        >
          {fasts.map((fast) => (
            <FastRow key={fast.id} fast={fast} now={now} />
          ))}
        </Box>
      </Card>
    </Box>
  );
}

function FastRow({ fast, now }: { fast: Session; now: Date }) {
  const t = useTokens();
  const { open } = useSheet();
  const running = fast.endedAt === null;
  const end = fast.endedAt ?? now;
  const lasted = durationMs(fast, now);

  return (
    <Box
      component="li"
      sx={{
        // The hairline between two rows.
        "&:not(:first-of-type)::before": {
          content: '""',
          display: "block",
          height: "1px",
          marginX: "16px",
          bgcolor: t.line,
        },
      }}
    >
      <ButtonBase
        onClick={() => open({ kind: "edit", id: fast.id })}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          width: "100%",
          minHeight: 64,
          padding: "8px 16px",
          boxSizing: "border-box",
          textAlign: "left",
          fontFamily: "inherit",
          color: t.ink,
          ...insetFocusRing(t.primary),
        }}
      >
        <Box
          component="span"
          sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}
        >
          <Box
            component="span"
            sx={{
              fontSize: rem(16),
              lineHeight: rem(24),
              fontWeight: 500,
              color: running ? t.primary : t.ink,
            }}
          >
            {running ? "In progress" : formatDay(end)}
          </Box>
          <Box
            component="span"
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              columnGap: "6px",
              fontSize: rem(14),
              lineHeight: rem(20),
              color: t.ink2,
            }}
          >
            <span>{formatMoment(fast.startedAt, end)}</span>
            <Icon name="arrow" size={14} />
            <Box component="span" sx={visuallyHidden}>
              to
            </Box>
            <span>{running ? "now" : formatTime(end)}</span>
          </Box>
        </Box>
        <Box
          component="span"
          sx={{
            flex: "none",
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
          }}
        >
          <Box
            component="span"
            sx={{
              fontSize: rem(16),
              lineHeight: rem(24),
              fontWeight: 500,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatSpan(lasted)}
          </Box>
          <Box
            component="span"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: rem(13),
              lineHeight: rem(20),
              color: t.ink2,
            }}
          >
            <StatusMark
              running={running}
              reached={reachedGoal(fast, now)}
              fraction={lasted / (fast.goalHours * HOUR_MS)}
            />
            {fast.goalHours}h goal
          </Box>
        </Box>
      </ButtonBase>
    </Box>
  );
}

interface StatusMarkProps {
  running: boolean;
  reached: boolean;
  /** How far a running fast has come towards its goal, from 0 to 1. */
  fraction: number;
}

/** Says in a glance, and in words to a screen reader, how the fast went. */
function StatusMark({ running, reached, fraction }: StatusMarkProps) {
  const t = useTokens();
  const frame = {
    width: 16,
    height: 16,
    viewBox: "0 0 16 16",
    role: "img",
    style: { flex: "none" },
  } as const;

  if (reached) {
    return (
      <svg {...frame} aria-label="Goal reached">
        <circle cx="8" cy="8" r="8" fill={t.primary} />
        <path
          d="M4.6 8.3l2.3 2.3 4.6-5"
          fill="none"
          stroke={t.onPrimary}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (running) {
    const around = 2 * Math.PI * 6.5;
    // Never quite empty: a fast that has only just begun still shows as one.
    const done = Math.min(1, Math.max(0.08, fraction)) * around;
    return (
      <svg {...frame} aria-label="Still running">
        <circle cx="8" cy="8" r="6.5" fill="none" stroke={t.track} strokeWidth="3" />
        <circle
          cx="8"
          cy="8"
          r="6.5"
          fill="none"
          stroke={t.primary}
          strokeWidth="3"
          strokeDasharray={`${done} ${around}`}
          transform="rotate(-90 8 8)"
        />
      </svg>
    );
  }

  return (
    <svg {...frame} aria-label="Goal not reached">
      <circle cx="8" cy="8" r="7" fill="none" stroke={t.field} strokeWidth="1.8" />
    </svg>
  );
}
