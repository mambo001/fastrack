import { useState } from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import IconButton from "@mui/material/IconButton";
import { Button, Snackbar, type SnackbarCloseReason } from "@mui/material";
import {
  format,
  formatDistanceStrict,
  formatDistanceToNowStrict,
} from "date-fns";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";

import { useFastContext } from "../../context";
import type { Session } from "../../../types";
import { deleteSession, restoreSession } from "../../../dexie/sessions";
import { useTapPause } from "../../../lib/tap-pause";

export const sessionFields = [
  "id",
  "goalHours",
  "startedAt",
  "endedAt",
] as const satisfies ReadonlyArray<keyof Session>;

const renderFormattedDate = (date: Date | null) => {
  return date ? format(date, "MMM, dd h:mm aa") : "";
};

const camelCaseToTitleCase = (str: string) => {
  const result = str.replace(/([A-Z])/g, " $1");
  return result.charAt(0).toUpperCase() + result.slice(1);
};

export function FastingSessionsTable() {
  const { sessions } = useFastContext();
  // The fast deleted last, kept so Undo can put it back.
  const [deleted, setDeleted] = useState<Session | null>(null);
  // Deleting moves the next row up and brings in the toast, and Undo moves
  // the rows back down, so both pause taps on the delete buttons and on the
  // toast.
  const [tapsPaused, pauseTaps] = useTapPause();

  const renderTableHeadRows = () => {
    if (sessions.length === 0) return null;

    const [_, ...remainingKeys] = sessionFields;
    return remainingKeys
      .map((key) => {
        if (key === "goalHours")
          return (
            <TableCell
              sx={{
                maxWidth: 55,
              }}
              size="small"
              key={key}
            >
              Goal
            </TableCell>
          );

        return <TableCell key={key}>{camelCaseToTitleCase(key)}</TableCell>;
      })
      .concat([
        <TableCell key="duration">Duration</TableCell>,
        <TableCell key="action">Action</TableCell>,
      ]);
  };

  const renderTableBodyRows = () => {
    return (
      sessions.length > 0 &&
      sessions.map((session) => (
        <TableRow key={session.id}>
          <TableCell>{session.goalHours}</TableCell>
          <TableCell>{renderFormattedDate(session.startedAt)}</TableCell>
          <TableCell>{renderFormattedDate(session.endedAt)}</TableCell>
          <TableCell>
            {session.endedAt
              ? formatDistanceStrict(session.startedAt, session.endedAt)
              : formatDistanceToNowStrict(session.startedAt)}
          </TableCell>
          <TableCell>
            <IconButton
              disabled={tapsPaused}
              onClick={() => handleDeleteClick(session.id)}
            >
              <DeleteOutlineOutlinedIcon />
            </IconButton>
          </TableCell>
        </TableRow>
      ))
    );
  };

  const handleDeleteClick = async (id: number) => {
    pauseTaps();
    const session = await deleteSession(id);
    if (session) setDeleted(session);
  };

  const handleUndoDeleteClick = async () => {
    if (!deleted) return;
    pauseTaps();
    setDeleted(null);
    await restoreSession(deleted);
  };

  const handleDeletedToastClose = (
    _event: unknown,
    reason?: SnackbarCloseReason,
  ) => {
    // A tap somewhere else must not take the Undo away.
    if (reason === "clickaway") return;
    setDeleted(null);
  };

  return (
    <>
      <TableContainer
        component={Paper}
        variant="outlined"
        sx={{ maxHeight: "70svh" }}
      >
        <Table>
          <TableHead>
            <TableRow>{renderTableHeadRows()}</TableRow>
          </TableHead>
          <TableBody>{renderTableBodyRows()}</TableBody>
        </Table>
      </TableContainer>
      <Snackbar
        // A new key restarts the countdown when another fast is deleted
        // while the toast is still showing.
        key={deleted?.id}
        open={deleted !== null}
        autoHideDuration={10_000}
        onClose={handleDeletedToastClose}
        message={"Session deleted"}
        // Sits above the bottom navigation instead of on top of it.
        sx={{ bottom: { xs: 72, sm: 80 } }}
        action={
          <>
            <Button
              color="secondary"
              size="small"
              disabled={tapsPaused}
              // The usual grey for a disabled button cannot be read on the
              // dark toast, and Undo must not look as if it were missing.
              sx={{ "&.Mui-disabled": { color: "secondary.main" } }}
              onClick={handleUndoDeleteClick}
            >
              UNDO
            </Button>
            <IconButton
              size="small"
              aria-label="close"
              color="inherit"
              disabled={tapsPaused}
              sx={{ "&.Mui-disabled": { color: "inherit" } }}
              onClick={() => setDeleted(null)}
            >
              <CloseOutlinedIcon fontSize="small" />
            </IconButton>
          </>
        }
      />
    </>
  );
}
