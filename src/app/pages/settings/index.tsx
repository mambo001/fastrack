import { useId, useRef, type ChangeEvent } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import { useColorScheme } from "@mui/material/styles";
import { format } from "date-fns";

import { Icon, type IconName } from "../../shell/icons";
import { Page } from "../../shell/page";
import { useToast } from "../../shell/toast";
import { rem, useTokens } from "../../theme";
import { Card, insetFocusRing, RowDivider } from "../../ui";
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
  const t = useTokens();
  const themeLabelId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const showToast = useToast();
  const setNotice = (message: string) => showToast({ message });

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
    <Page title="Settings">
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          padding: "12px 0 24px",
        }}
      >
        <SectionLabel>Appearance</SectionLabel>
        <Card
          sx={{
            padding: "12px 16px 16px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <Box
            component="span"
            id={themeLabelId}
            sx={{ fontSize: rem(16), lineHeight: rem(24) }}
          >
            Theme
          </Box>
          <ThemeChoice labelledBy={themeLabelId} />
        </Card>

        <SectionLabel spaced>Data</SectionLabel>
        <Card>
          <DataRow
            title="Export backup"
            note="Save every fast to a file"
            icon="exportFile"
            onClick={handleExportClick}
          />
          <RowDivider />
          <DataRow
            title="Import backup"
            note="Add the fasts from a backup file"
            icon="importFile"
            onClick={() => fileInput.current?.click()}
          />
        </Card>
        <input
          ref={fileInput}
          type="file"
          accept=".json,.csv,application/json,text/csv"
          hidden
          onChange={handleFileChosen}
        />
        <Box
          component="p"
          sx={{
            margin: "4px 4px 0",
            fontSize: rem(13),
            lineHeight: rem(18),
            color: t.ink2,
          }}
        >
          Fasts are kept on this device only, so a backup file is the only
          other copy.
        </Box>
      </Box>
    </Page>
  );
}

function SectionLabel({
  children,
  spaced = false,
}: {
  children: string;
  /** Sets it apart from the section above. */
  spaced?: boolean;
}) {
  const t = useTokens();
  return (
    <Box
      component="h2"
      sx={{
        margin: spaced ? "12px 4px 0" : "0 4px",
        fontSize: rem(13),
        lineHeight: rem(16),
        fontWeight: 500,
        letterSpacing: "0.3px",
        color: t.ink2,
      }}
    >
      {children}
    </Box>
  );
}

const THEMES = [
  { mode: "system", label: "System" },
  { mode: "light", label: "Light" },
  { mode: "dark", label: "Dark" },
] as const;

/** Three choices side by side, the current one raised. */
function ThemeChoice({ labelledBy }: { labelledBy: string }) {
  const t = useTokens();
  const { mode = "system", setMode } = useColorScheme();

  return (
    <Box
      role="group"
      aria-labelledby={labelledBy}
      sx={{
        display: "flex",
        gap: "2px",
        padding: "3px",
        borderRadius: "12px",
        bgcolor: t.trough,
      }}
    >
      {THEMES.map((theme) => {
        const on = theme.mode === mode;
        return (
          <ButtonBase
            key={theme.mode}
            aria-pressed={on}
            onClick={() => setMode(theme.mode)}
            sx={{
              flex: 1,
              height: 44,
              borderRadius: "9px",
              bgcolor: on ? t.thumb : "transparent",
              boxShadow: on ? "0 1px 3px rgba(0, 0, 0, 0.16)" : "none",
              fontFamily: "inherit",
              fontSize: rem(14),
              lineHeight: rem(20),
              fontWeight: on ? 500 : 400,
              color: on ? t.ink : t.ink2,
              ...insetFocusRing(t.primary),
            }}
          >
            {theme.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

interface DataRowProps {
  title: string;
  note: string;
  icon: IconName;
  onClick: () => void;
}

function DataRow({ title, note, icon, onClick }: DataRowProps) {
  const t = useTokens();
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        width: "100%",
        minHeight: 68,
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
        <Box component="span" sx={{ fontSize: rem(16), lineHeight: rem(24) }}>
          {title}
        </Box>
        <Box
          component="span"
          sx={{ fontSize: rem(14), lineHeight: rem(20), color: t.ink2 }}
        >
          {note}
        </Box>
      </Box>
      <Icon name={icon} size={22} color={t.ink2} />
    </ButtonBase>
  );
}
