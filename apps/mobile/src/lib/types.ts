/**
 * The app's data. Everything is saved on the phone first (see CONTEXT.md) and
 * copied to Supabase in the background. Weights are always kept in kg.
 */
import type { Audience } from "./audience";

export type SetType = "normal" | "warmup" | "failure" | "drop";
export type Unit = "kg" | "lb";

/** What the person planned for one set. null means that part has no goal. */
export interface SetGoal {
  weightKg: number | null;
  reps: number | null;
  seconds: number | null;
}

export interface WorkoutSet {
  id: string;
  type: SetType;
  weightKg: number | null;
  reps: number | null;
  seconds: number | null;
  done: boolean;
  /** Stays the same when the set is done, so the two can be compared (lib/goals.ts). */
  goal?: SetGoal | null;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  restSeconds: number;
  notes: string;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  name: string;
  routineId: string | null;
  /** ISO times. endedAt is null while the workout is still going. */
  startedAt: string;
  endedAt: string | null;
  notes: string;
  exercises: WorkoutExercise[];
  /** How many sets had a goal when the workout was finished, including ones not done. */
  goalSets?: number | null;
}

/** A finished workout with photos and words. The people in the spaces where it's shared see it too. */
export interface Post {
  id: string;
  workoutId: string;
  caption: string;
  /** What `keepPhoto` returned for each (lib/photos.ts). */
  photos: string[];
  createdAt: string;
  /** Null or missing means everyone in the person's spaces. */
  audience?: Audience;
}

/** A planned set in a routine. It has no id or tick: it's a template. */
export interface PlannedSet {
  type: SetType;
  weightKg: number | null;
  reps: number | null;
  seconds: number | null;
}

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  restSeconds: number;
  notes: string;
  sets: PlannedSet[];
}

export interface Routine {
  id: string;
  name: string;
  notes: string;
  createdAt: string;
  exercises: RoutineExercise[];
}

export interface Profile {
  name: string;
  /** Days a week the person wants to train. */
  weeklyGoal: number;
  unit: Unit;
  defaultRestSeconds: number;
}

/** Body and food for one training day. null means it wasn't written down. */
export interface DayLog {
  /** The training day, such as "2026-12-28". */
  id: string;
  weightKg: number | null;
  waistCm: number | null;
  fatPercent: number | null;
  musclePercent: number | null;
  /** Mostly added up from estimates. */
  energyKcal: number | null;
  proteinG: number | null;
  waterMl: number | null;
}

/** Something that still has to be copied to Supabase. */
export type SyncOp =
  | { kind: "workout"; id: string }
  | { kind: "routine"; id: string }
  /** `id` is the workout's: it has at most one post. */
  | { kind: "post"; id: string }
  /** `id` is the day. */
  | { kind: "day"; id: string }
  | { kind: "profile" };
