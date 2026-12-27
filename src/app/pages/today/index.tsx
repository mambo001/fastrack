import { useRef, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";

import { useFastContext } from "../../context";
import { Icon, type IconName } from "../../shell/icons";
import { Page, SHORT } from "../../shell/page";
import { useSheet } from "../../shell/sheet";
import { usePauseTaps } from "../../shell/tap-guard";
import { ToastSlot, useToast } from "../../shell/toast";
import { rem, useTokens } from "../../theme";
import { ActionButton, Card, insetFocusRing, RowDivider } from "../../ui";
import {
  endSession,
  resumeSession,
  startSession,
} from "../../../dexie/sessions";
import { formatAgo, formatMoment, formatSpan } from "../../../lib/format";
import { durationMs, goalTime, reachedGoal } from "../../../lib/session";
import { formatDuration, HOUR_MS, useNow } from "../../../lib/time";
import { useSize } from "../../../lib/use-size";
import type { Session } from "../../../types";
import { Ring } from "./ring";

export function Today() {
  const { isLoading, activeSession, sessions, goalHours } = useFastContext();
  const showToast = useToast();
  const { open: openSheet } = useSheet();
  // Start and Break take each other's place, and a toast comes in.
  const pauseTaps = usePauseTaps();
  // Takes away the toast of the fast that was ended last, if it still shows.
  const hideEndedToast = useRef<() => void>(() => undefined);
  // A running fast counts seconds. The rest only changes by the minute.
  const now = useNow(activeSession ? 1000 : 30_000);

  const handleStart = () => {
    pauseTaps();
    // With a new fast running, the one before it cannot be carried on.
    hideEndedToast.current();
    void startSession(goalHours);
  };

  const handleBreak = async () => {
    if (!activeSession) return;
    pauseTaps();
    const { id } = activeSession;
    await endSession(id);
    hideEndedToast.current = showToast({
      message: "Fast ended",
      undo: () => resumeSession(id),
    });
  };

  // Until the stored fasts are known there is no telling whether one is
  // running, so neither Start nor Break is offered. The frame of the screen
  // is drawn all the same, and nothing moves when the answer arrives.
  if (isLoading) {
    return (
      <Layout
        hero={{ fraction: 0, ringLabel: "Loading", lines: null }}
        facts={
          <>
            <Box sx={factRowSx} />
            <RowDivider />
            <Box sx={factRowSx} />
          </>
        }
        action={<Box sx={{ height: 52, [SHORT]: { height: 48 } }} />}
      />
    );
  }

  if (activeSession) {
    const reached = reachedGoal(activeSession, now);
    // Both rows lead to the same sheet: the start time and the goal are
    // changed side by side.
    const edit = () => openSheet({ kind: "edit", id: activeSession.id });
    return (
      <Layout
        hero={describeRunning(activeSession, now)}
        facts={
          <>
            <FactRow
              label="Started"
              value={formatMoment(activeSession.startedAt, now)}
              icon="edit"
              onClick={edit}
            />
            <RowDivider />
            <FactRow
              label="Goal"
              value={`${activeSession.goalHours} hours, ${formatMoment(goalTime(activeSession), now)}`}
              icon="chevronRight"
              onClick={edit}
            />
          </>
        }
        action={
          // Once the goal is reached, breaking the fast is the next step.
          <ActionButton
            variant={reached ? "filled" : "outlined"}
            onClick={handleBreak}
          >
            Break fast
          </ActionButton>
        }
      />
    );
  }

  return (
    <Layout
      hero={describeIdle(sessions, now)}
      facts={
        <>
          <FactRow
            label="Goal"
            value={`${goalHours} hours`}
            icon="chevronRight"
            onClick={() => openSheet({ kind: "goal" })}
          />
          <RowDivider />
          <FactRow
            label="If you start now"
            value={`until ${formatMoment(goalTime({ startedAt: now, goalHours }), now)}`}
          />
        </>
      }
      action={
        <ActionButton variant="filled" onClick={handleStart}>
          Start fast
        </ActionButton>
      }
    />
  );
}

interface LayoutProps {
  hero: HeroContent;
  facts: ReactNode;
  action: ReactNode;
}

function Layout({ hero, facts, action }: LayoutProps) {
  return (
    <Page title="Today">
      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          paddingBottom: "24px",
          [SHORT]: { gap: "12px", paddingBottom: "14px" },
        }}
      >
        <Hero {...hero} />
        <Card>{facts}</Card>
        <Box sx={{ position: "relative" }}>
          {/* Above the action, so that a toast never covers it. */}
          <ToastSlot kind="page" />
          {action}
        </Box>
      </Box>
    </Page>
  );
}

interface HeroLines {
  label: string;
  /** Sets the label in the accent colour with a check mark. */
  celebrate?: boolean;
  /** The big line in the middle. */
  headline?: string;
  /** A headline of words takes less room than a running clock. */
  headlineIsText?: boolean;
  detail: string;
}

interface HeroContent {
  /** How much of the ring is filled, from 0 to 1. */
  fraction: number;
  ringLabel: string;
  lines: HeroLines | null;
}

function describeRunning(session: Session, now: Date): HeroContent {
  const elapsed = durationMs(session, now);
  const goal = session.goalHours * HOUR_MS;

  if (elapsed >= goal) {
    const past = elapsed - goal;
    return {
      fraction: 1,
      ringLabel: `Goal of ${session.goalHours} hours reached`,
      lines: {
        label: "Goal reached",
        celebrate: true,
        headline: formatDuration(elapsed),
        detail:
          past < 60_000 ? "Reached just now" : `${formatSpan(past)} past your goal`,
      },
    };
  }

  return {
    fraction: elapsed / goal,
    ringLabel: `${Math.floor((elapsed / goal) * 100)}% of ${session.goalHours} hours`,
    lines: {
      label: "Fasting for",
      headline: formatDuration(elapsed),
      detail: `${formatSpan(goal - elapsed, "up")} to go`,
    },
  };
}

/** The fast that ended last, whatever order they were logged in. */
function lastEnded(sessions: readonly Session[]): Session | null {
  let latest: Session | null = null;
  for (const session of sessions) {
    if (!session.endedAt) continue;
    if (!latest?.endedAt || session.endedAt > latest.endedAt) latest = session;
  }
  return latest;
}

function describeIdle(sessions: readonly Session[], now: Date): HeroContent {
  const last = lastEnded(sessions);
  if (!last?.endedAt) {
    return {
      fraction: 0,
      ringLabel: "No fast running",
      lines: { label: "Not fasting", detail: "Start your first fast below" },
    };
  }

  const lasted = formatSpan(durationMs(last, now));
  return {
    fraction: 0,
    ringLabel: "No fast running",
    lines: {
      label: "Last fast ended",
      headline: formatAgo(now.getTime() - last.endedAt.getTime()),
      headlineIsText: true,
      detail: reachedGoal(last, now)
        ? `${lasted}, goal reached`
        : `${lasted} of ${last.goalHours}h`,
    },
  };
}

// The ring takes two thirds of the height that is left over, so that it has
// air above and below on a short screen, up to its size on an ordinary phone.
const LARGEST_RING = 296;
const SMALLEST_RING = 150;
const SHARE_OF_HEIGHT = 0.66;

function Hero({ fraction, ringLabel, lines }: HeroContent) {
  const [ref, size] = useSize<HTMLDivElement>();
  const diameter = size
    ? Math.max(
        SMALLEST_RING,
        Math.floor(
          Math.min(LARGEST_RING, size.width, size.height * SHARE_OF_HEIGHT),
        ),
      )
    : null;

  return (
    <Box
      ref={ref}
      sx={{
        flex: 1,
        // Below this the screen scrolls instead of squeezing the ring.
        minHeight: 190,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {diameter !== null && (
        <Ring diameter={diameter} fraction={fraction} label={ringLabel}>
          {lines && <HeroText lines={lines} diameter={diameter} />}
        </Ring>
      )}
    </Box>
  );
}

function HeroText({ lines, diameter }: { lines: HeroLines; diameter: number }) {
  const t = useTokens();
  const roomy = diameter >= 260;
  // Sized to the ring, so that a clock of six digits always fits inside it.
  const clock = Math.min(52, Math.max(34, Math.round(diameter * 0.18)));
  const headline = lines.headlineIsText ? Math.round(clock * 0.7) : clock;

  return (
    <>
      <Box
        component="span"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          fontSize: rem(14),
          lineHeight: rem(20),
          fontWeight: lines.celebrate ? 500 : 400,
          color: lines.celebrate ? t.primary : t.ink2,
        }}
      >
        {lines.celebrate && <Icon name="check" size={18} strokeWidth={2.5} />}
        {lines.label}
      </Box>
      {lines.headline && (
        <span
          style={{
            fontSize: headline,
            lineHeight: `${Math.round(headline * 1.15)}px`,
            fontWeight: 400,
            // Digits of one width, so the clock does not shiver as it ticks.
            fontVariantNumeric: "tabular-nums",
            letterSpacing: "-0.5px",
          }}
        >
          {lines.headline}
        </span>
      )}
      <Box
        component="span"
        sx={{
          maxWidth: 190,
          fontSize: rem(roomy ? 16 : 14),
          lineHeight: rem(roomy ? 24 : 20),
          fontWeight: 500,
        }}
      >
        {lines.detail}
      </Box>
    </>
  );
}

const factRowSx = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  width: "100%",
  minHeight: 56,
  padding: "0 16px",
  boxSizing: "border-box",
  [SHORT]: { minHeight: 52 },
} as const;

interface FactRowProps {
  label: string;
  value: string;
  icon?: IconName;
  /** Makes the row a button. */
  onClick?: () => void;
}

function FactRow({ label, value, icon, onClick }: FactRowProps) {
  const t = useTokens();
  const content = (
    <>
      <Box
        component="span"
        sx={{ flex: 1, fontSize: rem(14), lineHeight: rem(20), color: t.ink2 }}
      >
        {label}
      </Box>
      <Box
        component="span"
        sx={{
          fontSize: rem(16),
          lineHeight: rem(24),
          fontWeight: 500,
          textAlign: "right",
        }}
      >
        {value}
      </Box>
      {icon && <Icon name={icon} size={20} color={t.ink2} />}
    </>
  );

  if (!onClick) return <Box sx={factRowSx}>{content}</Box>;
  return (
    <ButtonBase
      aria-label={`${label}: ${value}`}
      onClick={onClick}
      sx={{
        ...factRowSx,
        textAlign: "left",
        fontFamily: "inherit",
        color: t.ink,
        ...insetFocusRing(t.primary),
      }}
    >
      {content}
    </ButtonBase>
  );
}
