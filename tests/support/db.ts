import type { Page } from "@playwright/test";

export const HOUR = 3_600_000;

/** A fast to put in the database before the app starts. */
export interface SeedSession {
  goalHours: number;
  startedAt: Date;
  endedAt: Date | null;
}

/** A finished fast that started `hoursAgo` hours ago and lasted `lasted` hours. */
export function finished(hoursAgo: number, lasted: number, goalHours = 16) {
  const startedAt = new Date(Date.now() - hoursAgo * HOUR);
  return {
    goalHours,
    startedAt,
    endedAt: new Date(startedAt.getTime() + lasted * HOUR),
  } satisfies SeedSession;
}

/** A fast that started `hoursAgo` hours ago and is still going. */
export function running(hoursAgo: number, goalHours = 16) {
  return {
    goalHours,
    startedAt: new Date(Date.now() - hoursAgo * HOUR),
    endedAt: null,
  } satisfies SeedSession;
}

/**
 * Opens the app with the given fasts already stored. The database is written
 * from a page on the same origin that does not run the app (the manifest), in
 * the shape the current version uses (Dexie version 3 is IndexedDB version 30).
 */
export async function openAppWith(page: Page, sessions: SeedSession[]) {
  await page.goto("./manifest.json");
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("Sessions", 30);
        open.onupgradeneeded = () => {
          const store = open.result.createObjectStore("sessions", {
            keyPath: "id",
            autoIncrement: true,
          });
          store.createIndex("startedAt", "startedAt");
        };
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("sessions", "readwrite");
          for (const row of rows) {
            tx.objectStore("sessions").add({
              goalHours: row.goalHours,
              startedAt: new Date(row.startedAt),
              endedAt: row.endedAt === null ? null : new Date(row.endedAt),
            });
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    sessions.map((session) => ({
      goalHours: session.goalHours,
      startedAt: session.startedAt.getTime(),
      endedAt: session.endedAt?.getTime() ?? null,
    })),
  );
  await page.goto("./");
}

/** A stored row as it really is in IndexedDB, with dates as ISO strings. */
export type StoredRow = Record<string, unknown> & {
  id: number;
  startedAt: string;
  endedAt: string | null;
};

/** Reads every stored fast straight from IndexedDB, ordered by id. */
export function readSessions(page: Page): Promise<StoredRow[]> {
  return page.evaluate(
    () =>
      new Promise<StoredRow[]>((resolve, reject) => {
        const open = indexedDB.open("Sessions");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const all = db.transaction("sessions").objectStore("sessions").getAll();
          all.onerror = () => reject(all.error);
          all.onsuccess = () => {
            db.close();
            resolve(
              all.result.map((row) => ({
                ...row,
                startedAt: row.startedAt.toISOString(),
                endedAt: row.endedAt ? row.endedAt.toISOString() : null,
              })),
            );
          };
        };
      }),
  );
}
