import { useRef, useState, type ChangeEvent } from "react";
import {
  Container,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import ArrowForwardIosOutlinedIcon from "@mui/icons-material/ArrowForwardIosOutlined";
import { format } from "date-fns";

import { SettingsList } from "./list";
import { db } from "../../../dexie/db";
import { importSessions } from "../../../dexie/sessions";
import { BackupError, parseBackup, serializeBackup } from "../../../lib/backup";

function downloadFile(content: string, filename: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function describeImport(added: number, skipped: number): string {
  const fasts = `${added} ${added === 1 ? "fast" : "fasts"}`;
  if (added === 0 && skipped === 0) return "That backup has no fasts in it.";
  if (added === 0) return "Nothing new to import.";
  if (skipped === 0) return `Imported ${fasts}.`;
  return `Imported ${fasts}, skipped ${skipped}.`;
}

export function Settings() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleExportClick = async () => {
    try {
      const now = new Date();
      downloadFile(
        serializeBackup(await db.sessions.toArray(), now),
        `fastrack-backup-${format(now, "yyyy-MM-dd")}.json`,
      );
    } catch {
      setNotice("Could not export the backup.");
    }
  };

  const handleFileChosen = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared so that choosing the same file again is still a change.
    event.target.value = "";
    if (!file) return;
    try {
      const { added, skipped } = await importSessions(
        parseBackup(await file.text()),
      );
      setNotice(describeImport(added, skipped));
    } catch (error) {
      setNotice(
        error instanceof BackupError
          ? error.message
          : "Could not import that file.",
      );
    }
  };

  return (
    <Container
      sx={{
        flex: 1,
        maxWidth: {
          xs: "100%",
          sm: "500px",
          md: "750px",
          lg: "800px",
          xl: "800px",
        },
      }}
    >
      <Stack marginTop={6} paddingBottom={4} gap={2}>
        <Typography variant="h5">Settings</Typography>
        <Stack gap={1}>
          <Typography variant="body1" fontWeight={500}>
            Appearance
          </Typography>
          <SettingsList />
        </Stack>
        <Stack gap={1}>
          <Typography variant="body1" fontWeight={500}>
            Data
          </Typography>
          <List sx={{ width: "100%", bgcolor: "background.paper" }}>
            <ListItem disablePadding>
              <ListItemButton onClick={handleExportClick}>
                <ListItemText
                  primary="Export backup"
                  secondary="Save every fast to a file"
                />
                <ArrowForwardIosOutlinedIcon color="action" fontSize="small" />
              </ListItemButton>
            </ListItem>
            <ListItem disablePadding>
              <ListItemButton onClick={() => fileInput.current?.click()}>
                <ListItemText
                  primary="Import backup"
                  secondary="Add the fasts from a backup file"
                />
                <ArrowForwardIosOutlinedIcon color="action" fontSize="small" />
              </ListItemButton>
            </ListItem>
          </List>
          <input
            ref={fileInput}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            hidden
            onChange={handleFileChosen}
          />
        </Stack>
      </Stack>
      <Snackbar
        open={notice !== null}
        autoHideDuration={6000}
        onClose={() => setNotice(null)}
        message={notice}
        // Sits above the bottom navigation instead of on top of it.
        sx={{ bottom: { xs: 72, sm: 80 } }}
      />
    </Container>
  );
}
