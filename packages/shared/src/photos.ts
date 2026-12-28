import type { CommandErrorCode } from "./commands";

/** What the server sends back about a meal, a body report, a gym machine or a spoken routine. */

export type PhotoAbout = "meal" | "report" | "machine";

export interface MealItem {
  name: string;
  /** Such as "2 pieces" or "1 bowl". Empty if it can't be told. */
  amount: string;
  /** Always an estimate, so it's a range. */
  kcal_low: number;
  kcal_high: number;
  protein_g: number;
}

export interface MealResult {
  /** At least one. */
  items: MealItem[];
  /** The person's own words, when the meal was spoken or typed. */
  heard?: string;
}

/** Only what the report prints. Null means it isn't there. At least one has a value. */
export interface ReportResult {
  weight_kg: number | null;
  waist_cm: number | null;
  fat_percent: number | null;
  muscle_percent: number | null;
}

export interface MachineResult {
  name: string;
  /** False when it could be something else. The app then says so. */
  sure: boolean;
  /** Ids from our own list, the usual one first. Empty if we have none for it. */
  exercise_ids: string[];
}

export interface RoutineLine {
  /** As it was said. */
  said: string;
  /** Null when it isn't clearly one of our exercises. */
  exercise_id: string | null;
  sets: number | null;
  reps: number | null;
  weight_kg: number | null;
}

export interface RoutineResult {
  /** Empty if no name was said. */
  name: string;
  /** At least one. */
  lines: RoutineLine[];
  heard: string;
}

export type PhotoErrorCode =
  | CommandErrorCode
  | "bad_file" // not a JPEG or PNG
  | "not_found"; // no food, numbers, machine or exercises in it

export interface PhotoError {
  error: { code: PhotoErrorCode };
  /** What was heard, so the person can see what went wrong. */
  heard?: string;
}

/** Checked by the app and the server. The app makes photos far smaller than this. */
export const MAX_PHOTO_MB = 5;
