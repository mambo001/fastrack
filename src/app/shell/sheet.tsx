import { useCallback, useEffect, useId, useRef, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import SwipeableDrawer from "@mui/material/SwipeableDrawer";
import { useLocation, useNavigate } from "react-router";

import { rem, useTokens } from "../theme";
import { focusRing } from "../ui";
import { Icon } from "./icons";
import { SHORT } from "./page";
import { usePauseTaps } from "./tap-guard";

/** The sheets there are, and what each needs to know. */
export type Sheet = { kind: "goal" } | { kind: "edit"; id: number };

function readSheet(state: unknown): Sheet | null {
  if (typeof state !== "object" || state === null) return null;
  const sheet = (state as { sheet?: unknown }).sheet;
  if (typeof sheet !== "object" || sheet === null) return null;
  const { kind, id } = sheet as { kind?: unknown; id?: unknown };
  if (kind === "goal") return { kind };
  if (kind === "edit" && typeof id === "number") return { kind, id };
  return null;
}

// The history entry that is already being left, so that two requests to
// close the same sheet go back one step and not two.
let leavingKey: string | null = null;

/**
 * Whether going back stays inside the app. The router numbers its history
 * entries from zero and keeps the number in each entry's state.
 */
function hasEntryBefore(): boolean {
  const state: unknown = window.history.state;
  const idx =
    typeof state === "object" && state !== null
      ? (state as { idx?: unknown }).idx
      : undefined;
  return typeof idx === "number" && idx > 0;
}

/**
 * Which sheet is open, and the two ways to change that.
 *
 * An open sheet is an entry in the browser's history, on the same address as
 * the screen under it. That makes the back button and the back gesture close
 * the sheet instead of leaving the screen, which is what a phone leads one
 * to expect.
 */
export function useSheet() {
  const location = useLocation();
  const navigate = useNavigate();
  const pauseTaps = usePauseTaps();
  const sheet = readSheet(location.state);

  // close() is often called after waiting for a save, when this render's
  // values are old. The refs hold the current ones.
  const current = useRef({ key: location.key, isOpen: sheet !== null });
  current.current = { key: location.key, isOpen: sheet !== null };
  const { pathname, search } = location;

  const open = useCallback(
    (next: Sheet) => {
      // The sheet slides in under the finger.
      pauseTaps();
      navigate({ pathname, search }, { state: { sheet: next } });
    },
    [navigate, pauseTaps, pathname, search],
  );

  // Once the entry has been left it is no longer being left. The forward
  // button can bring the sheet back, and then it has to close again.
  useEffect(() => {
    if (leavingKey !== null && leavingKey !== location.key) leavingKey = null;
  }, [location.key]);

  const close = useCallback(() => {
    const { key, isOpen } = current.current;
    if (!isOpen || leavingKey === key) return;
    // The sheet slides away and uncovers the screen.
    pauseTaps();
    if (hasEntryBefore()) {
      leavingKey = key;
      navigate(-1);
    } else {
      // Nothing to go back to, so the entry itself gives the sheet up.
      navigate({ pathname, search }, { replace: true, state: null });
    }
  }, [navigate, pauseTaps, pathname, search]);

  return { sheet, open, close };
}

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** A line under the title. */
  hint?: string;
  /** Adds a close button next to the title. */
  closeButton?: boolean;
  children: ReactNode;
}

/** A panel that slides up over the screen and has to be dealt with first. */
export function BottomSheet({
  open,
  onClose,
  title,
  hint,
  closeButton = false,
  children,
}: BottomSheetProps) {
  const t = useTokens();
  const titleId = useId();

  return (
    <SwipeableDrawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      // It can be dragged down to close, never dragged up from the edge.
      onOpen={() => undefined}
      disableSwipeToOpen
      disableDiscovery
      // Closed means gone, so every opening starts from a clean state.
      ModalProps={{ keepMounted: false }}
      slotProps={{
        backdrop: { sx: { backgroundColor: t.scrim } },
        paper: {
          role: "dialog",
          "aria-modal": true,
          "aria-labelledby": titleId,
          sx: {
            maxWidth: 480,
            marginX: "auto",
            maxHeight: "calc(100% - 24px)",
            borderRadius: "24px 24px 0 0",
            bgcolor: t.surface,
            backgroundImage: "none",
            color: t.ink,
            boxShadow: t.sheetShadow,
            padding: "10px 0 calc(24px + env(safe-area-inset-bottom))",
            [SHORT]: {
              paddingBottom: "calc(16px + env(safe-area-inset-bottom))",
            },
          },
        },
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          flex: "none",
          width: 36,
          height: 4,
          borderRadius: "2px",
          bgcolor: t.field,
          margin: "0 auto 6px",
        }}
      />
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: closeButton ? "0 12px 0 24px" : "6px 24px 0",
        }}
      >
        <Box
          component="h2"
          id={titleId}
          sx={{
            margin: 0,
            fontSize: rem(20),
            lineHeight: rem(28),
            fontWeight: 500,
          }}
        >
          {title}
        </Box>
        {closeButton && (
          <ButtonBase
            aria-label="Close"
            onClick={onClose}
            sx={{
              width: 44,
              height: 44,
              borderRadius: "22px",
              color: t.ink2,
              ...focusRing(t.primary),
            }}
          >
            <Icon name="close" size={22} />
          </ButtonBase>
        )}
      </Box>
      {hint && (
        <Box
          component="p"
          sx={{
            margin: 0,
            padding: "0 24px",
            fontSize: rem(14),
            lineHeight: rem(20),
            color: t.ink2,
          }}
        >
          {hint}
        </Box>
      )}
      {children}
    </SwipeableDrawer>
  );
}
