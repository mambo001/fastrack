import {
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import { endOfDay } from "date-fns";

import { useFastContext } from "../context";
import { Icon } from "../shell/icons";
import { SHORT } from "../shell/page";
import { BottomSheet, useSheet } from "../shell/sheet";
import { useToast } from "../shell/toast";
import { rem, useTokens, type Tokens } from "../theme";
import { focusRing } from "../ui";
import {
  deleteSession,
  restoreSession,
  SessionError,
  updateSession,
} from "../../dexie/sessions";
import {
  formatSpan,
  fromInputValue,
  toInputValue,
} from "../../lib/format";
import { durationMs, findTimeProblem, reachedGoal } from "../../lib/session";
import { HOUR_MS, useNow } from "../../lib/time";
import { GOAL_HOURS, type Session } from "../../types";

/** Changes the times and the goal of one fast, or removes it. */
export function EditSheet() {
  const { sheet, close } = useSheet();
  const { sessions } = useFastContext();
  const id = sheet?.kind === "edit" ? sheet.id : null;
  const session =
    id === null ? null : (sessions.find((one) => one.id === id) ?? null);

  // The sheet takes a moment to slide away. Until it has, it keeps showing
  // the fast it was opened for, even when that fast has just been deleted.
  const lastShown = useRef<Session | null>(null);
  if (session) lastShown.current = session;
  const shown = lastShown.current;

  return (
    <BottomSheet
      open={session !== null}
      onClose={close}
      title="Edit fast"
      closeButton
    >
      {shown && <EditForm key={shown.id} session={shown} onDone={close} />}
    </BottomSheet>
  );
}

interface EditFormProps {
  session: Session;
  /** Closes the sheet. */
  onDone: () => void;
}

function EditForm({ session, onDone }: EditFormProps) {
  const t = useTokens();
  const showToast = useToast();
  const now = useNow(1000);
  const running = session.endedAt === null;

  // What has been typed or picked in each field. null means the field was
  // left alone: it shows what is stored, and follows it should the fast be
  // changed somewhere else while the sheet is open.
  const [typedStart, setTypedStart] = useState<string | null>(null);
  const [typedEnd, setTypedEnd] = useState<string | null>(null);
  const [pickedGoal, setPickedGoal] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // The fields hold what a date and time field holds: local time, to the
  // minute.
  const storedStart = toInputValue(session.startedAt);
  const storedEnd = session.endedAt ? toInputValue(session.endedAt) : "";
  const started = typedStart ?? storedStart;
  const ended = typedEnd ?? storedEnd;
  const goalHours = pickedGoal ?? session.goalHours;

  // A field that says what is stored stands for the stored time exactly,
  // seconds included, whether it was left alone or typed back to it.
  const startedAt =
    started === storedStart ? session.startedAt : fromInputValue(started);
  const endedAt =
    session.endedAt === null
      ? null
      : ended === storedEnd
        ? session.endedAt
        : fromInputValue(ended);
  const problem = findTimeProblem({ startedAt, endedAt }, now);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (problem || saving) return;

    const changes: Partial<Omit<Session, "id">> = {};
    if (startedAt !== session.startedAt) changes.startedAt = startedAt;
    if (endedAt !== null && endedAt !== session.endedAt) {
      changes.endedAt = endedAt;
    }
    if (goalHours !== session.goalHours) changes.goalHours = goalHours;
    if (Object.keys(changes).length === 0) {
      onDone();
      return;
    }

    setSaving(true);
    try {
      await updateSession(session.id, changes);
    } catch (error) {
      setSaving(false);
      setSaveError(
        error instanceof SessionError
          ? error.message
          : "Could not save the changes.",
      );
      return;
    }
    onDone();
    const { id, ...before } = session;
    showToast({
      message: "Fast updated",
      undo: () =>
        updateSession(id, before).then(
          () => true,
          () => false,
        ),
    });
  };

  const handleRemove = async () => {
    onDone();
    const removed = await deleteSession(session.id);
    if (!removed) return;
    showToast({
      message: running ? "Fast discarded" : "Fast deleted",
      undo: () => restoreSession(removed),
    });
  };

  const draft = { startedAt, endedAt, goalHours };
  const lasted = formatSpan(durationMs(draft, now));
  let summary: string;
  if (problem) {
    summary = `Fix the ${problem.field === "startedAt" ? "start" : "end"} time to save.`;
  } else if (reachedGoal(draft, now)) {
    summary = running
      ? `Fasting for ${lasted}, goal reached`
      : `Lasted ${lasted}, goal reached`;
  } else if (running) {
    const left = goalHours * HOUR_MS - durationMs(draft, now);
    summary = `Fasting for ${lasted}, ${formatSpan(left, "up")} to go`;
  } else {
    summary = `Lasted ${lasted} of ${goalHours}h`;
  }

  // Keeps the picker from offering days that have not come yet. Later today
  // stays possible to pick and is turned down in words instead, because a
  // limit that moved with the clock would have to change under an open picker.
  const latest = toInputValue(endOfDay(now));

  // The goal of an imported fast need not be one of the usual ones.
  const goals = [...new Set([...GOAL_HOURS, session.goalHours])].sort(
    (a, b) => a - b,
  );

  return (
    <Box
      component="form"
      noValidate
      onSubmit={handleSave}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        padding: "8px 24px 0",
        [SHORT]: { gap: "12px", paddingTop: "4px" },
      }}
    >
      <Field
        label="Started"
        error={problem?.field === "startedAt" ? problem.message : null}
      >
        {(props) => (
          <Box
            component="input"
            type="datetime-local"
            value={started}
            max={latest}
            onChange={(event) => setTypedStart(event.target.value)}
            {...props}
          />
        )}
      </Field>

      {!running && (
        <Field
          label="Ended"
          error={problem?.field === "endedAt" ? problem.message : null}
        >
          {(props) => (
            <Box
              component="input"
              type="datetime-local"
              value={ended}
              max={latest}
              onChange={(event) => setTypedEnd(event.target.value)}
              {...props}
            />
          )}
        </Field>
      )}

      <Field label="Goal" error={null}>
        {(props) => (
          <Box sx={{ position: "relative" }}>
            <Box
              component="select"
              value={goalHours}
              onChange={(event) => setPickedGoal(Number(event.target.value))}
              {...props}
              sx={{ ...props.sx, appearance: "none", paddingRight: "44px" }}
            >
              {goals.map((hours) => (
                <option key={hours} value={hours}>
                  {hours} hours
                </option>
              ))}
            </Box>
            <Box
              sx={{
                position: "absolute",
                right: 14,
                top: "50%",
                transform: "translateY(-50%) rotate(90deg)",
                display: "flex",
                color: t.ink2,
                pointerEvents: "none",
              }}
            >
              <Icon name="chevronRight" size={20} />
            </Box>
          </Box>
        )}
      </Field>

      <Box
        component="p"
        role="status"
        sx={{
          margin: 0,
          fontSize: rem(14),
          lineHeight: rem(20),
          color: saveError ? t.danger : t.ink2,
        }}
      >
        {saveError ?? summary}
      </Box>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "4px",
          // The text buttons line their labels up with the fields.
          marginX: "-12px",
          paddingRight: "12px",
        }}
      >
        <TextButton color={t.danger} onClick={handleRemove}>
          {running ? "Discard" : "Delete"}
        </TextButton>
        <Box sx={{ flex: 1 }} />
        <TextButton color={t.primary} onClick={onDone}>
          Cancel
        </TextButton>
        <ButtonBase
          type="submit"
          disabled={problem !== null || saving}
          sx={{
            height: 44,
            marginLeft: "4px",
            padding: "0 24px",
            borderRadius: "22px",
            bgcolor: t.primary,
            color: t.onPrimary,
            fontFamily: "inherit",
            fontSize: rem(16),
            lineHeight: rem(24),
            fontWeight: 500,
            "&.Mui-disabled": { bgcolor: t.tint, color: t.ink2 },
            ...focusRing(t.primary),
          }}
        >
          Save
        </ButtonBase>
      </Box>
    </Box>
  );
}

const controlSx = (t: Tokens, invalid: boolean) =>
  ({
    display: "block",
    boxSizing: "border-box",
    width: "100%",
    // Date fields refuse to shrink on some phones without this.
    minWidth: 0,
    height: 52,
    margin: 0,
    padding: "0 14px",
    borderRadius: "12px",
    border: invalid ? `2px solid ${t.danger}` : `1px solid ${t.field}`,
    bgcolor: t.surface,
    color: t.ink,
    fontFamily: "inherit",
    // Sixteen pixels or more, or an iPhone zooms in on the field.
    fontSize: rem(16),
    lineHeight: rem(24),
    textAlign: "left",
    "&::-webkit-date-and-time-value": { textAlign: "left" },
    [SHORT]: { height: 48 },
  }) as const;

interface ControlProps {
  id: string;
  sx: ReturnType<typeof controlSx>;
  "aria-invalid": boolean | undefined;
  "aria-describedby": string | undefined;
}

interface FieldProps {
  label: string;
  /** What is wrong with the value, shown under the field. */
  error: string | null;
  /** Renders the control itself with the given props. */
  children: (props: ControlProps) => ReactNode;
}

function Field({ label, error, children }: FieldProps) {
  const t = useTokens();
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <Box
        component="label"
        htmlFor={id}
        sx={{ fontSize: rem(14), lineHeight: rem(20), color: t.ink2 }}
      >
        {label}
      </Box>
      {children({
        id,
        sx: controlSx(t, error !== null),
        "aria-invalid": error !== null ? true : undefined,
        "aria-describedby": error !== null ? errorId : undefined,
      })}
      {error !== null && (
        <Box
          component="span"
          id={errorId}
          sx={{ fontSize: rem(13), lineHeight: rem(18), color: t.danger }}
        >
          {error}
        </Box>
      )}
    </Box>
  );
}

interface TextButtonProps {
  color: string;
  onClick: () => void;
  children: ReactNode;
}

function TextButton({ color, onClick, children }: TextButtonProps) {
  return (
    <ButtonBase
      type="button"
      onClick={onClick}
      sx={{
        height: 44,
        padding: "0 12px",
        borderRadius: "22px",
        color,
        fontFamily: "inherit",
        fontSize: rem(16),
        lineHeight: rem(24),
        fontWeight: 500,
        ...focusRing(color),
      }}
    >
      {children}
    </ButtonBase>
  );
}
