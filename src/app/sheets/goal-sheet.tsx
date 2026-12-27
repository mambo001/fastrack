import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";

import { useFastContext } from "../context";
import { BottomSheet, useSheet } from "../shell/sheet";
import { SHORT } from "../shell/page";
import { rem, useTokens } from "../theme";
import { insetFocusRing } from "../ui";
import { formatMoment } from "../../lib/format";
import { goalTime } from "../../lib/session";
import { useNow } from "../../lib/time";
import { GOAL_HOURS, type GoalHours } from "../../types";

/** Picks the goal the next fast starts with. */
export function GoalSheet() {
  const { sheet, close } = useSheet();
  const { isLoading, activeSession, setGoalHours } = useFastContext();

  const handlePick = (hours: GoalHours) => {
    setGoalHours(hours);
    close();
  };

  return (
    <BottomSheet
      // A running fast has its own goal, which is changed by editing the
      // fast. Whether one is running is not known until the fasts are read.
      open={sheet?.kind === "goal" && !isLoading && !activeSession}
      onClose={close}
      title="Fasting goal"
      hint="When each one ends if you start now."
    >
      <GoalOptions onPick={handlePick} />
    </BottomSheet>
  );
}

function GoalOptions({ onPick }: { onPick: (hours: GoalHours) => void }) {
  const t = useTokens();
  const { goalHours } = useFastContext();
  const now = useNow(30_000);

  return (
    <Box
      role="radiogroup"
      aria-label="Fasting goal"
      sx={{ marginTop: "12px", [SHORT]: { marginTop: "8px" } }}
    >
      {GOAL_HOURS.map((hours) => {
        const selected = hours === goalHours;
        const until = goalTime({ startedAt: now, goalHours: hours });
        return (
          <ButtonBase
            key={hours}
            role="radio"
            aria-checked={selected}
            onClick={() => onPick(hours)}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              width: "100%",
              minHeight: 52,
              padding: "0 24px",
              textAlign: "left",
              fontFamily: "inherit",
              bgcolor: selected ? t.tint : "transparent",
              [SHORT]: { minHeight: 48 },
              ...insetFocusRing(t.primary),
            }}
          >
            <Box
              aria-hidden="true"
              sx={{
                flex: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 20,
                height: 20,
                boxSizing: "border-box",
                borderRadius: "10px",
                border: `2px solid ${selected ? t.primary : t.field}`,
              }}
            >
              {selected && (
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: "5px",
                    bgcolor: t.primary,
                  }}
                />
              )}
            </Box>
            <Box
              component="span"
              sx={{
                flex: 1,
                fontSize: rem(16),
                lineHeight: rem(24),
                fontWeight: selected ? 500 : 400,
              }}
            >
              {hours} hours
            </Box>
            <Box
              component="span"
              sx={{ fontSize: rem(14), lineHeight: rem(20), color: t.ink2 }}
            >
              until {formatMoment(until, now)}
            </Box>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
