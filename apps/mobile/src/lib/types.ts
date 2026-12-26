/**
 * The app's data. Everything is saved on the phone first (see CONTEXT.md) and
 * copied to Supabase in the background. Weights are always kept in kg.
 */

export type SetType = "normal" | "warmup" | "failure" | "drop";
export type Unit = "kg" | "lb";

export interface WorkoutSet {
  id: string;
  type: SetType;
  weightKg: number | null;
  reps: number | null;
  seconds: number | null;
  done: boolean;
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
