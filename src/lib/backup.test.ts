import { describe, expect, test } from "bun:test";

import {
  BackupError,
  type BackupSession,
  parseBackup,
  planImport,
  serializeBackup,
} from "./backup";

const at = (iso: string) => new Date(iso);

const finished: BackupSession = {
  goalHours: 16,
  startedAt: at("2026-03-10T12:00:00.123Z"),
  endedAt: at("2026-03-11T05:30:00.456Z"),
};
const running: BackupSession = {
  goalHours: 20,
  startedAt: at("2026-03-12T12:00:00.000Z"),
  endedAt: null,
};

describe("backup file", () => {
  test("survives a round trip, to the millisecond", () => {
    const text = serializeBackup([finished, running], at("2026-03-12T13:00:00Z"));
    expect(parseBackup(text)).toEqual([finished, running]);
  });

  test("is written oldest first whatever order it was given", () => {
    const text = serializeBackup([running, finished], at("2026-03-12T13:00:00Z"));
    expect(parseBackup(text)).toEqual([finished, running]);
  });

  test("writes dates as ISO strings", () => {
    const text = serializeBackup([finished], at("2026-03-12T13:00:00Z"));
    expect(JSON.parse(text).sessions[0]).toEqual({
      goalHours: 16,
      startedAt: "2026-03-10T12:00:00.123Z",
      endedAt: "2026-03-11T05:30:00.456Z",
    });
  });

  test.each([
    ["not json at all", "hello"],
    ["json that is not a backup", '{"some":"thing"}'],
    ["a backup from another app", '{"app":"other","sessions":[]}'],
    ["json with a broken tail", '{"app":"fastrack","sessions":['],
  ])("rejects %s", (_name, text) => {
    expect(() => parseBackup(text)).toThrow(BackupError);
  });

  test("names the row that is wrong", () => {
    const text = JSON.stringify({
      app: "fastrack",
      sessions: [
        { goalHours: 16, startedAt: "2026-03-10T12:00:00Z", endedAt: null },
        { goalHours: 16, startedAt: "yesterday-ish", endedAt: null },
      ],
    });
    expect(() => parseBackup(text)).toThrow("Row 2 has no valid start time.");
  });

  test("names a row whose end time cannot be read", () => {
    const text = JSON.stringify({
      app: "fastrack",
      sessions: [
        { goalHours: 16, startedAt: "2026-03-10T12:00:00Z", endedAt: "later" },
      ],
    });
    expect(() => parseBackup(text)).toThrow("Row 1 has no valid end time.");
  });

  test("can be read back even when a fast does not end after it starts", () => {
    // The app can hold such fasts (the clock was set back, or the fast was
    // broken the moment it began), so a backup has to bring them back too.
    const odd: BackupSession[] = [
      {
        goalHours: 16,
        startedAt: at("2026-03-10T12:00:00Z"),
        endedAt: at("2026-03-10T11:00:00Z"),
      },
      {
        goalHours: 16,
        startedAt: at("2026-03-11T12:00:00Z"),
        endedAt: at("2026-03-11T12:00:00Z"),
      },
    ];
    const text = serializeBackup(odd, at("2026-03-12T13:00:00Z"));
    expect(parseBackup(text)).toEqual(odd);
  });
});

describe("old CSV export", () => {
  const csv = [
    "window,startedAt,endedAt,isArchived,id",
    "16,Tue Mar 10 2026 20:00:00 GMT+0800 (Singapore Standard Time),Wed Mar 11 2026 13:30:00 GMT+0800 (Singapore Standard Time),false,1",
    "18,Wed Mar 11 2026 20:00:00 GMT+0800 (Singapore Standard Time),Thu Mar 12 2026 15:00:00 GMT+0800 (Singapore Standard Time),true,2",
    "20,Thu Mar 12 2026 20:00:00 GMT+0800 (Singapore Standard Time),,false,3",
    "",
  ].join("\n");

  test("is read with its local times and offsets", () => {
    expect(parseBackup(csv)).toEqual([
      {
        goalHours: 16,
        startedAt: at("2026-03-10T12:00:00Z"),
        endedAt: at("2026-03-11T05:30:00Z"),
      },
      // Archived rows are kept, the same way the database upgrade keeps them.
      {
        goalHours: 18,
        startedAt: at("2026-03-11T12:00:00Z"),
        endedAt: at("2026-03-12T07:00:00Z"),
      },
      { goalHours: 20, startedAt: at("2026-03-12T12:00:00Z"), endedAt: null },
    ]);
  });

  test("copes with quoted fields and Windows line endings", () => {
    const quoted =
      'window,startedAt,endedAt,isArchived,id\r\n16,"Tue Mar 10 2026 20:00:00 GMT+0800 (Somewhere, Standard Time)",,false,1\r\n';
    expect(parseBackup(quoted)).toEqual([
      { goalHours: 16, startedAt: at("2026-03-10T12:00:00Z"), endedAt: null },
    ]);
  });

  test("keeps a fast that began and ended within the same second", () => {
    // The export wrote whole seconds, so this fast ends when it starts. One
    // such row must not stop every other fast from being imported.
    const sameSecond = [
      "window,startedAt,endedAt,isArchived,id",
      "16,Tue Mar 10 2026 20:00:00 GMT+0800 (Singapore Standard Time),Tue Mar 10 2026 20:00:00 GMT+0800 (Singapore Standard Time),false,1",
      "16,Wed Mar 11 2026 20:00:00 GMT+0800 (Singapore Standard Time),Thu Mar 12 2026 13:30:00 GMT+0800 (Singapore Standard Time),false,2",
    ].join("\n");
    expect(parseBackup(sameSecond)).toEqual([
      {
        goalHours: 16,
        startedAt: at("2026-03-10T12:00:00Z"),
        endedAt: at("2026-03-10T12:00:00Z"),
      },
      {
        goalHours: 16,
        startedAt: at("2026-03-11T12:00:00Z"),
        endedAt: at("2026-03-12T05:30:00Z"),
      },
    ]);
  });

  test("is rejected when the columns are not the expected ones", () => {
    expect(() => parseBackup("name,amount\ncoffee,3\n")).toThrow(BackupError);
  });
});

describe("planning an import", () => {
  test("adds everything to an empty device", () => {
    expect(planImport([], [finished, running])).toEqual({
      toAdd: [finished, running],
      skipped: 0,
    });
  });

  test("importing the same backup twice adds nothing", () => {
    expect(planImport([finished, running], [finished, running])).toEqual({
      toAdd: [],
      skipped: 2,
    });
  });

  test("treats a fast from the old CSV, which lost its milliseconds, as the same fast", () => {
    const fromCsv = { ...finished, startedAt: at("2026-03-10T12:00:00.000Z") };
    expect(planImport([finished], [fromCsv]).toAdd).toEqual([]);
  });

  test("does not import a running fast next to one that is already running", () => {
    const alreadyRunning = { startedAt: at("2026-03-13T08:00:00Z"), endedAt: null };
    expect(planImport([alreadyRunning], [finished, running])).toEqual({
      toAdd: [finished],
      skipped: 1,
    });
  });

  test("keeps only one of two running fasts in the same file", () => {
    const alsoRunning = { ...running, startedAt: at("2026-03-13T12:00:00Z") };
    expect(planImport([], [running, alsoRunning])).toEqual({
      toAdd: [running],
      skipped: 1,
    });
  });
});
