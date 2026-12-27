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
        // Archived rows come back as ordinary rows. Nothing is removed by the
        // upgrade: version 2 already restored them every time the history
        // page opened, so this is what its users were seeing anyway.
        delete session.isArchived;
      }),
  );
