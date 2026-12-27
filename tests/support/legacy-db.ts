import type { Page } from "@playwright/test";

/** A session row the way the app stored it up to database version 2. */
export interface LegacySession {
  window: string;
  startedAt: string;
  endedAt: string | null;
  /** Left out for a row written by version 1, which had no such field. */
  isArchived?: boolean;
}

/**
 * Creates the "Sessions" database exactly as version 2 of the app left it
 * (Dexie version 2 is IndexedDB version 20) and fills it with rows. The page
 * must already be on the app's origin.
 */
export async function seedLegacyDatabase(page: Page, rows: LegacySession[]) {
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("Sessions", 20);
        open.onupgradeneeded = () => {
          const store = open.result.createObjectStore("sessions", {
            keyPath: "id",
            autoIncrement: true,
          });
          for (const name of ["window", "startedAt", "endedAt", "isArchived"]) {
            store.createIndex(name, name);
          }
        };
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("sessions", "readwrite");
          for (const row of rows) {
            tx.objectStore("sessions").add({
              window: row.window,
              startedAt: new Date(row.startedAt),
              endedAt: row.endedAt ? new Date(row.endedAt) : null,
              ...(row.isArchived === undefined
                ? {}
                : { isArchived: row.isArchived }),
            });
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    rows,
  );
}
