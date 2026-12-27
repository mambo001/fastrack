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
  /** True until the stored fasts have been read for the first time. */
  isLoading: boolean;
  /** Every stored fast, newest first. */
  sessions: readonly Session[];
  /** The fast that is running now, if any. */
  activeSession: Session | null;
  /** The goal the next fast will start with. */
  goalHours: GoalHours;
  setGoalHours: (hours: GoalHours) => void;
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
  // undefined until the first read from IndexedDB has finished.
  const stored = useLiveQuery(() =>
    db.sessions.orderBy("startedAt").reverse().toArray(),
  );
  const sessions = stored ?? NO_SESSIONS;
  const [goalHours, setGoalHours] = useState<GoalHours>(GOAL_HOURS[0]);

  const activeSession = useMemo(() => findRunning(sessions), [sessions]);

  return (
    <FastContext.Provider
      value={{
        isLoading: stored === undefined,
        sessions,
        activeSession,
        goalHours,
        setGoalHours,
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
