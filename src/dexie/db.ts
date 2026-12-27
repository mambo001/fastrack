import { Dexie, type EntityTable } from "dexie";

import { GOAL_HOURS, type Session } from "../types";

export const db = new Dexie("Sessions") as Dexie & {
  sessions: EntityTable<Session, "id">;
};

// Version 2 stored the goal as a string called `window` and hid deleted rows
// behind an `isArchived` flag instead of removing them.
db.version(2).stores({
  sessions: "++id, window, startedAt, endedAt, isArchived",
});

db.version(3)
  .stores({ sessions: "++id, startedAt" })
  .upgrade((tx) =>
    tx
      .table("sessions")
      .toCollection()
      .modify((session) => {
        const hours = Number(session.window);
        session.goalHours =
          Number.isFinite(hours) && hours > 0 ? hours : GOAL_HOURS[0];
        delete session.window;
        // Nothing is removed by the upgrade, so every row that version 2 kept
        // out of the history list is listed again. There are two kinds:
        // deleted rows, which version 2 only flagged (and un-flagged again
        // whenever the history page opened), and rows written by version 1,
        // which have no flag at all and so never passed version 2's
        // `isArchived === false` filter.
        delete session.isArchived;
      }),
  );
