import type { Session } from "../types";
import { db } from "./db";

function findRunning(): Promise<Session | undefined> {
  return db.sessions.filter((session) => session.endedAt === null).first();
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
