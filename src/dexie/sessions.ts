import { type BackupSession, planImport } from "../lib/backup";
import type { Session } from "../types";
import { db } from "./db";

function findRunning(): Promise<Session | undefined> {
  return db.sessions.filter((session) => session.endedAt === null).first();
}

/**
 * Starts a fast and returns its id. If one is already running nothing is
 * added and that fast's id is returned, so a second tap on Start before the
 * screen has caught up cannot create a second fast.
 */
export function startSession(goalHours: number): Promise<number> {
  return db.transaction("rw", db.sessions, async () => {
    const running = await findRunning();
    if (running) return running.id;
    return db.sessions.add({ goalHours, startedAt: new Date(), endedAt: null });
  });
}

export async function endSession(id: number): Promise<void> {
  await db.sessions.update(id, { endedAt: new Date() });
}

/**
 * Undo for endSession: the fast carries on as if it had never been ended.
 * Returns false when another fast has been started in the meantime.
 */
export function resumeSession(id: number): Promise<boolean> {
  return db.transaction("rw", db.sessions, async () => {
    if (await findRunning()) return false;
    return (await db.sessions.update(id, { endedAt: null })) === 1;
  });
}

/** Removes a fast and returns it, so the caller can offer to put it back. */
export function deleteSession(id: number): Promise<Session | undefined> {
  return db.transaction("rw", db.sessions, async () => {
    const session = await db.sessions.get(id);
    if (session) await db.sessions.delete(id);
    return session;
  });
}

/**
 * Undo for deleteSession: puts the fast back under its old id. Returns false
 * when it was running and another fast has been started since, because only
 * one fast can run at a time.
 */
export function restoreSession(session: Session): Promise<boolean> {
  return db.transaction("rw", db.sessions, async () => {
    if (session.endedAt === null && (await findRunning())) return false;
    await db.sessions.put(session);
    return true;
  });
}

/** Adds the fasts from a backup that are not on this device yet. */
export function importSessions(
  incoming: readonly BackupSession[],
): Promise<{ added: number; skipped: number }> {
  return db.transaction("rw", db.sessions, async () => {
    const { toAdd, skipped } = planImport(
      await db.sessions.toArray(),
      incoming,
    );
    await db.sessions.bulkAdd(toAdd);
    return { added: toAdd.length, skipped };
  });
}
