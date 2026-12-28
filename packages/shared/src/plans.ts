import type { CommandErrorCode } from "./commands";

/** What the server sends back after reading a workout plan from a photo, PDF or Word file. */

/** One line of the plan. Anything the page doesn't say is null, never guessed. */
export interface PlanLine {
  /** As it's written on the page, so the person can compare. */
  written: string;
  /** Null when it isn't clearly one of our exercises. The person then chooses. */
  exercise_id: string | null;
  sets: number;
  /** The lower number of a range: 8 for "8-12". */
  reps: number | null;
  weight_kg: number | null;
  seconds: number | null;
}

export interface PlanDay {
  /** "Push", "Day 2" or "Monday". Empty if the page has no heading. */
  label: string;
  week: number | null;
  /** 0 is Monday, like the rest of Inko. */
  weekday: number | null;
  lines: PlanLine[];
}

export interface PlanResult {
  title: string;
  /** At least one, and each has at least one line. */
  days: PlanDay[];
}

export type PlanErrorCode =
  | CommandErrorCode
  | "bad_file" // not a PDF, Word file, JPEG or PNG, or it can't be opened
  | "no_plan"; // it was read, but has no exercises

export interface PlanError {
  error: { code: PlanErrorCode };
}

/** Checked by the app and the server. Each page costs credits. */
export const MAX_PLAN_PAGES = 10;
export const MAX_PLAN_MB = 10;
