/**
 * What Inko can do with one sentence, after our own code has checked it.
 *
 * Voice, typing and later the buddy call all produce these same actions, so
 * saving them has to be written only once.
 */

import type { MuscleGroup } from "./exercises";

export interface SetGroup {
  /** "4 sets of 10" is one group with sets 4. "10, 8, 6" is three groups. */
  sets: number;
  /** null means the person didn't say it. We never guess. */
  reps: number | null;
  /** Always kg. Pounds are converted before this point. */
  weight_kg: number | null;
}

export interface LogSets {
  type: "log_sets";
  exercise_id: string;
  /** "add" puts these on top. "day_total" means "this is all I did today". */
  mode: "add" | "day_total";
  groups: SetGroup[];
}

/** Changes the last entry. null means "leave this as it is". */
export interface FixLast {
  type: "fix_last";
  /** "10 reps the" after logging 4 sets fixes all 4, unless one set was named. */
  which: "all" | "last_set";
  exercise_id: string | null;
  sets: number | null;
  reps: number | null;
  weight_kg: number | null;
}

export interface UndoLast {
  type: "undo_last";
}

export type SetGoal =
  | { type: "set_goal"; kind: "day_sets"; exercise_id: string; target: number }
  | { type: "set_goal"; kind: "week_days"; exercise_id: null; target: number };

export interface GetSummary {
  type: "get_summary";
  period: "today" | "week";
}

export type Action = LogSets | FixLast | UndoLast | SetGoal | GetSummary;

/** Why Inko has to ask before doing anything. The app turns it into words. */
export type Question =
  | "off_topic" // not about training
  | "unclear" // about training, but we can't tell what to do
  | "which_exercise"
  | "how_many" // a set count or goal the person didn't clearly say
  | "check_number"; // a number that can't be right, such as 900 kg

/**
 * A command that changes no set: the rest timer, or which exercise is on the screen.
 *
 * It's kept apart from Action on purpose. An app from before this existed ignores it
 * and says it didn't understand. As an Action, it would have undone the last set.
 */
export type Control =
  | { type: "rest"; do: "skip" }
  /** Seconds to add. Below zero makes the rest shorter. */
  | { type: "rest"; do: "change"; seconds: number }
  /** null means the exercise's usual rest. */
  | { type: "rest"; do: "start"; seconds: number | null }
  | { type: "go"; to: "next" | "previous" }
  /** "Same again": log the last finished set once more. */
  | { type: "repeat" }
  /** A question about past workouts. The app answers it from the phone. */
  | {
      type: "ask";
      about: "last" | "best" | "count";
      /** An exercise's id, "open" for the one on the screen, or null for whole workouts. */
      exercise: string | null;
      muscle: MuscleGroup | null;
      period: HistoryPeriod;
    };

/**
 * A question from "Ask Inko", outside a workout. The server sends it only when the app
 * says `mode=ask`, because older apps don't know it. The app works out the answer.
 */
export interface PastQuestion {
  /**
   * done: what they did. last: when, and what, they last did. count: training days.
   * neglected: the muscle that waited longest. summary: how it went in general.
   */
  about: "done" | "last" | "best" | "count" | "sets" | "volume" | "progress" | "records" | "neglected" | "summary";
  exercise: string | null;
  muscle: MuscleGroup | null;
  period: PastPeriod;
}

export const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
/** A weekday is the latest one before today. `days` is that many days until today. */
export type PastPeriod = HistoryPeriod | "yesterday" | "last_year" | (typeof WEEKDAYS)[number] | { days: number };

/** A number is a month, 1 to 12: the latest one that has begun. */
export type HistoryPeriod = "any" | "today" | "week" | "last_week" | "month" | "last_month" | "year" | number;
