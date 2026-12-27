/**
 * The app's data. Everything is saved on the phone first (see CONTEXT.md) and
 * copied to Supabase in the background. Weights are always kept in kg.
 */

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

/** A finished workout shared to the feed. For now the feed is only on this phone. */
export interface Post {
  id: string;
  workoutId: string;
  caption: string;
  /** What `keepPhoto` returned for each (lib/photos.ts). */
  photos: string[];
  createdAt: string;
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

/** Something that still has to be copied to Supabase. */
export type SyncOp =
  | { kind: "workout"; id: string }
  | { kind: "routine"; id: string }
  | { kind: "profile" };
