/** Fasting goals offered in the picker, in hours. */
export const GOAL_HOURS = [16, 18, 20, 24, 36, 48, 72] as const;
export type GoalHours = (typeof GOAL_HOURS)[number];

export interface Session {
  id: number;
  /** How long the fast aims to last, in hours. */
  goalHours: number;
  startedAt: Date;
  /** null while the fast is still running. */
  endedAt: Date | null;
}
