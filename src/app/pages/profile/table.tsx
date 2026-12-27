import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import IconButton from "@mui/material/IconButton";
import {
  format,
  formatDistanceStrict,
  formatDistanceToNowStrict,
} from "date-fns";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";

import { useFastContext } from "../../context";
import type { Session } from "../../../types";
import { deleteSession, restoreSession } from "../../../dexie/sessions";
import { usePauseTaps } from "../../shell/tap-guard";
import { useToast } from "../../shell/toast";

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
  const showToast = useToast();
  // Deleting moves the next row up and brings in the toast.
  const pauseTaps = usePauseTaps();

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
            <IconButton onClick={() => handleDeleteClick(session.id)}>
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
    if (!session) return;
    showToast({
      message: "Fast deleted",
      undo: () => restoreSession(session),
    });
  };

  return (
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
  );
}
