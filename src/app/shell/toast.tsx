import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { createPortal } from "react-dom";
import ButtonBase from "@mui/material/ButtonBase";
import Snackbar, { type SnackbarCloseReason } from "@mui/material/Snackbar";

import { rem, useTokens } from "../theme";
import { usePauseTaps } from "./tap-guard";

export interface ToastOptions {
  message: string;
  /**
   * Adds an Undo button that runs this. Resolve to false when it turned out
   * to be too late to undo, and the toast says so.
   */
  undo?: () => Promise<boolean | void> | boolean | void;
}

type ShowToast = (toast: ToastOptions) => () => void;

interface Shown extends ToastOptions {
  id: number;
}

interface Slots {
  nav: HTMLElement | null;
  page: HTMLElement | null;
}

const ShowToastContext = createContext<ShowToast>(() => () => undefined);
const SlotContext = createContext<
  (slot: keyof Slots, element: HTMLElement | null) => void
>(() => undefined);

// Long enough to notice a mistake and reach for the button.
const UNDO_MS = 10_000;
const NOTICE_MS = 6_000;

/**
 * One toast for the whole app, so an Undo is still there after changing
 * screens. A new toast takes the place of the one before it.
 */
export function ToastProvider({ children }: PropsWithChildren) {
  const t = useTokens();
  const pauseTaps = usePauseTaps();
  const [shown, setShown] = useState<Shown | null>(null);
  const [open, setOpen] = useState(false);
  const [slots, setSlots] = useState<Slots>({ nav: null, page: null });
  const lastId = useRef(0);
  // The toast whose Undo has been used already.
  const usedUndoOf = useRef(0);

  const show = useCallback<ShowToast>((toast) => {
    const id = ++lastId.current;
    setShown({ ...toast, id });
    setOpen(true);
    // Takes this toast away again, unless another one has replaced it.
    return () => {
      if (lastId.current === id) setOpen(false);
    };
  }, []);

  const setSlot = useCallback(
    (slot: keyof Slots, element: HTMLElement | null) =>
      setSlots((current) =>
        current[slot] === element ? current : { ...current, [slot]: element },
      ),
    [],
  );

  const handleClose = (_event: unknown, reason?: SnackbarCloseReason) => {
    // A tap somewhere else must not take the Undo away.
    if (reason === "clickaway") return;
    setOpen(false);
  };

  const handleUndo = async () => {
    const undo = shown?.undo;
    // The button is still there while the toast slides away. A second press
    // in that time must not undo again.
    if (!undo || usedUndoOf.current === shown.id) return;
    usedUndoOf.current = shown.id;
    // The toast goes away and whatever was undone comes back under the finger.
    pauseTaps();
    setOpen(false);
    if ((await undo()) === false) {
      show({ message: "That can no longer be undone." });
    }
  };

  // A screen can offer a better place than above the navigation.
  const target = slots.page ?? slots.nav;

  return (
    <ShowToastContext.Provider value={show}>
      <SlotContext.Provider value={setSlot}>
        {children}
        {shown &&
          target &&
          createPortal(
            <Snackbar
              // A new key restarts the countdown for a new toast.
              key={shown.id}
              open={open}
              autoHideDuration={shown.undo ? UNDO_MS : NOTICE_MS}
              onClose={handleClose}
              sx={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 12,
                top: "auto",
                transform: "none",
                display: "block",
                // Above the screen it belongs to and under any sheet. The
                // library would put it on top of everything, where its Undo
                // could be tapped through a sheet that has opened since.
                zIndex: 1,
              }}
            >
              <div
                role="status"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  minHeight: 52,
                  padding: shown.undo ? "0 6px 0 16px" : "8px 16px",
                  boxSizing: "border-box",
                  borderRadius: 12,
                  background: t.toast,
                  color: t.onToast,
                  boxShadow: "0 6px 20px rgba(0, 0, 0, 0.28)",
                  fontSize: rem(14),
                  lineHeight: rem(20),
                }}
              >
                <span style={{ flex: 1 }}>{shown.message}</span>
                {shown.undo && (
                  <ButtonBase
                    onClick={handleUndo}
                    sx={{
                      height: 44,
                      padding: "0 12px",
                      borderRadius: "22px",
                      font: "inherit",
                      fontWeight: 500,
                      letterSpacing: "0.3px",
                      color: t.toastAction,
                      "&.Mui-focusVisible": {
                        outline: `2px solid ${t.toastAction}`,
                      },
                    }}
                  >
                    Undo
                  </ButtonBase>
                )}
              </div>
            </Snackbar>,
            target,
          )}
      </SlotContext.Provider>
    </ShowToastContext.Provider>
  );
}

/**
 * Returns the function that shows a toast. That function returns another
 * one, which takes the toast away again if it is still the one showing.
 */
export function useToast(): ShowToast {
  return useContext(ShowToastContext);
}

interface ToastSlotProps {
  /** "nav" is the usual place. A screen passes "page" to offer its own. */
  kind: keyof Slots;
  /** Room to leave at both sides, in pixels. */
  inset?: number;
}

/**
 * Marks where the toast floats: just above the element this is placed in,
 * which has to be positioned.
 */
export function ToastSlot({ kind, inset = 0 }: ToastSlotProps) {
  const setSlot = useContext(SlotContext);
  const ref = useMemo(
    () => (element: HTMLElement | null) => setSlot(kind, element),
    [kind, setSlot],
  );

  return (
    <div
      ref={ref}
      style={{
        position: "absolute",
        left: inset,
        right: inset,
        bottom: "100%",
        height: 0,
      }}
    />
  );
}
