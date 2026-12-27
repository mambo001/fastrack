import type { Session } from "../types";

/**
 * A fast as it travels in a backup file. There is no id: the device that
 * imports it assigns its own.
 */
export type BackupSession = Omit<Session, "id">;

/** Thrown for a file that cannot be imported; the message is shown as is. */
export class BackupError extends Error {}

const APP = "fastrack";
const FORMAT_VERSION = 1;
const NOT_A_BACKUP = "This file is not a fastrack backup.";

const byStart = (a: BackupSession, b: BackupSession) =>
  a.startedAt.getTime() - b.startedAt.getTime();

export function serializeBackup(
  sessions: readonly BackupSession[],
  exportedAt: Date,
): string {
  return JSON.stringify(
    {
      app: APP,
      version: FORMAT_VERSION,
      exportedAt: exportedAt.toISOString(),
      sessions: [...sessions].sort(byStart).map((session) => ({
        goalHours: session.goalHours,
        startedAt: session.startedAt.toISOString(),
        endedAt: session.endedAt?.toISOString() ?? null,
      })),
    },
    null,
    2,
  );
}

/**
 * Reads a backup made by serializeBackup, or a CSV exported by the app before
 * it had backups. Throws a BackupError when the file is neither or has a row
 * that cannot be read.
 *
 * Times are taken as they are, even when a fast does not end after it starts.
 * The app can hold such fasts, and the old CSV's whole seconds make a very
 * short one end the moment it starts, so refusing them would let one odd row
 * stop a whole history from being restored.
 */
export function parseBackup(text: string): BackupSession[] {
  return text.trimStart().startsWith("{")
    ? parseJsonBackup(text)
    : parseCsvExport(text);
}

function parseJsonBackup(text: string): BackupSession[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError(NOT_A_BACKUP);
  }
  if (!isRecord(data) || data.app !== APP || !Array.isArray(data.sessions)) {
    throw new BackupError(NOT_A_BACKUP);
  }
  return data.sessions.map((row: unknown, index) => {
    if (!isRecord(row)) throw new BackupError(`Row ${index + 1} is not a fast.`);
    return toSession(row.goalHours, row.startedAt, row.endedAt, index + 1);
  });
}

function parseCsvExport(text: string): BackupSession[] {
  const [header, ...rows] = parseCsv(text);
  const startColumn = header?.indexOf("startedAt") ?? -1;
  const endColumn = header?.indexOf("endedAt") ?? -1;
  // The goal column was called "window" in the old exports.
  const goalColumn = header?.findIndex(
    (name) => name === "goalHours" || name === "window",
  ) ?? -1;
  if (startColumn === -1 || endColumn === -1 || goalColumn === -1) {
    throw new BackupError(NOT_A_BACKUP);
  }
  return rows
    .filter((row) => row.some((field) => field !== ""))
    .map((row, index) =>
      toSession(
        Number(row[goalColumn]),
        stripZoneName(row[startColumn] ?? ""),
        stripZoneName(row[endColumn] ?? "") || null,
        index + 1,
      ),
    );
}

/**
 * The old CSV wrote dates the way Date.toString() does, for example
 * "Sun Dec 27 2026 10:30:01 GMT+0800 (Singapore Standard Time)". The offset
 * is all that is needed; the name in brackets is dropped because not every
 * engine accepts it.
 */
function stripZoneName(value: string): string {
  return value.replace(/\s*\([^)]*\)\s*$/, "").trim();
}

function toSession(
  goal: unknown,
  start: unknown,
  end: unknown,
  rowNumber: number,
): BackupSession {
  if (typeof goal !== "number" || !Number.isFinite(goal) || goal <= 0) {
    throw new BackupError(`Row ${rowNumber} has no valid goal.`);
  }
  const startedAt = toDate(start);
  if (!startedAt) {
    throw new BackupError(`Row ${rowNumber} has no valid start time.`);
  }
  if (end === null || end === undefined) {
    return { goalHours: goal, startedAt, endedAt: null };
  }
  const endedAt = toDate(end);
  if (!endedAt) {
    throw new BackupError(`Row ${rowNumber} has no valid end time.`);
  }
  return { goalHours: goal, startedAt, endedAt };
}

function toDate(value: unknown): Date | null {
  if (typeof value !== "string" || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Splits CSV text into rows of fields, honouring double-quoted fields. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[index + 1] === '"') {
        field += '"';
        index++;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") field += char;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/**
 * Decides which imported fasts are new. A fast is already present when one
 * with the same start time exists; times are compared to the second because
 * the old CSV export dropped milliseconds. A running fast is not imported
 * when one is already running, since only one can run at a time.
 */
export function planImport(
  existing: readonly Pick<Session, "startedAt" | "endedAt">[],
  incoming: readonly BackupSession[],
): { toAdd: BackupSession[]; skipped: number } {
  const secondOf = (date: Date) => Math.floor(date.getTime() / 1000);
  const known = new Set(existing.map((session) => secondOf(session.startedAt)));
  let hasRunning = existing.some((session) => session.endedAt === null);

  const toAdd: BackupSession[] = [];
  let skipped = 0;
  for (const session of [...incoming].sort(byStart)) {
    const second = secondOf(session.startedAt);
    const isRunning = session.endedAt === null;
    if (known.has(second) || (isRunning && hasRunning)) {
      skipped++;
      continue;
    }
    known.add(second);
    if (isRunning) hasRunning = true;
    toAdd.push(session);
  }
  return { toAdd, skipped };
}
