import {
  createContext,
  useContext,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { GOAL_HOURS, type GoalHours, type Session } from "../types";
import { db } from "../dexie/db";

interface FastContextValue {
  /** Every stored fast, newest first. */
  sessions: readonly Session[];
  /** The fast that is running now, if any. */
  activeSession: Session | null;
  /** The goal the next fast will start with. */
  goalHours: GoalHours;
  setGoalHours: (hours: GoalHours) => void;
  startSession: () => Promise<void>;
  endSession: () => Promise<void>;
}

const FastContext = createContext<FastContextValue | null>(null);

const NO_SESSIONS: readonly Session[] = [];

/** The oldest fast without an end time; `sessions` is newest first. */
function findRunning(sessions: readonly Session[]): Session | null {
  for (let index = sessions.length - 1; index >= 0; index--) {
    const session = sessions[index];
    if (session && session.endedAt === null) return session;
  }
  return null;
}

export function FastProvider(props: PropsWithChildren) {
  const sessions =
    useLiveQuery(() => db.sessions.orderBy("startedAt").reverse().toArray()) ??
    NO_SESSIONS;
  const [goalHours, setGoalHours] = useState<GoalHours>(GOAL_HOURS[0]);

  const activeSession = useMemo(() => findRunning(sessions), [sessions]);

  const startSession = async () => {
    await db.sessions.add({ goalHours, startedAt: new Date(), endedAt: null });
  };

  const endSession = async () => {
    if (!activeSession) return;
    await db.sessions.update(activeSession.id, { endedAt: new Date() });
  };

  return (
    <FastContext.Provider
      value={{
        sessions,
        activeSession,
        goalHours,
        setGoalHours,
        startSession,
        endSession,
      }}
    >
      {props.children}
    </FastContext.Provider>
  );
}

// eslint-disable-next-line
export const useFastContext = () => {
  const context = useContext(FastContext);
  if (context === null) {
    throw new Error("useFastContext must be used within a FastProvider");
  }
  return context;
};
