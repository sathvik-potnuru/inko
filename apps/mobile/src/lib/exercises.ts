import { EXERCISES, type Exercise, type ExerciseKind, type MuscleGroup } from "@inko/shared";
import type { Equipment } from "./equipment";
import { findExercises } from "./search";

export const MUSCLE_GROUPS: readonly MuscleGroup[] = ["chest", "back", "legs", "shoulders", "arms", "core", "cardio"];

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  chest: "Chest",
  back: "Back",
  legs: "Legs",
  shoulders: "Shoulders",
  arms: "Arms",
  core: "Core",
  cardio: "Cardio",
};

/** An exercise the person made. Its id starts with "custom_" and never changes. */
export interface CustomExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  kind: ExerciseKind;
  equipment: Equipment;
  /** Taken off the list, but kept so past workouts still show its name. */
  removed?: boolean;
}

export const MAX_EXERCISE_NAME = 40;

const KINDS: readonly ExerciseKind[] = ["weight_reps", "reps", "duration"];
const EQUIPMENT: Record<Equipment, true> = {
  barbell: true, dumbbell: true, ez_bar: true, t_bar: true, cable: true, leg_press: true,
  leg_machine: true, pull_up_bar: true, dip_bars: true, mat: true, ball: true,
  machine: true, smith: true, kettlebell: true, ab_wheel: true, treadmill: true, bike: true,
};
/** Often done with no added weight. */
const BODYWEIGHT: readonly Equipment[] = ["mat", "pull_up_bar", "dip_bars"];

const BY_ID = new Map<string, Exercise>(EXERCISES.map((e) => [e.id, e]));
let custom = new Map<string, CustomExercise & Exercise>();

/** The store calls this whenever the person's own exercises change, so every lookup below knows them. */
export function setCustomExercises(list: readonly CustomExercise[]): void {
  custom = new Map(list.map((e) => [e.id, { ...e, aliases: [], bodyweight: BODYWEIGHT.includes(e.equipment) }]));
}

/**
 * Joins this device's own exercises with the account's, so one device can't erase
 * what another one added. This device wins when both have one, but one that was
 * taken off the list anywhere stays off.
 */
export function joinExercises(mine: readonly CustomExercise[], account: readonly CustomExercise[]): CustomExercise[] {
  const removed = new Set(account.filter((e) => e.removed).map((e) => e.id));
  return [
    ...mine.map((e) => (removed.has(e.id) && !e.removed ? { ...e, removed: true } : e)),
    ...account.filter((e) => !mine.some((m) => m.id === e.id)),
  ];
}

export const isCustom = (id: string) => id.startsWith("custom_");
export const customExercise = (id: string): CustomExercise | undefined => custom.get(id);

/** Finds an exercise. An unknown id still gets a readable stand-in, so old data never crashes a screen. */
export function exerciseById(id: string): Exercise {
  return BY_ID.get(id) ?? custom.get(id) ?? { id, name: isCustom(id) ? "Custom exercise" : id.replace(/_/g, " "), muscleGroup: "core", aliases: [] };
}

export function exerciseKind(id: string): ExerciseKind {
  return exerciseById(id).kind ?? "weight_reps";
}

/** Everything that can be added to a workout: the person's own first, then the built-in ones. */
export function allExercises(): Exercise[] {
  return [...[...custom.values()].filter((e) => !e.removed), ...EXERCISES];
}

/** The exercises that fit what was typed, best first (lib/search.ts). An empty search gives them all. */
export function searchExercises(query: string, muscle: MuscleGroup | null): Exercise[] {
  return findExercises(query, allExercises().filter((e) => !muscle || e.muscleGroup === muscle));
}

/**
 * Cardio is counted in minutes and a plank in seconds. Both are saved as seconds, so
 * the database and history don't need to know which one it was.
 */
export const inMinutes = (id: string) => exerciseKind(id) === "duration" && exerciseById(id).muscleGroup === "cardio";

/** Why a name can't be used, or null if it's fine. `ownId` is the exercise being edited. */
export function nameProblem(name: string, ownId?: string): string | null {
  const wanted = name.trim().toLowerCase();
  if (!wanted) return "Give it a name.";
  const same = allExercises().find((e) => e.id !== ownId && e.name.toLowerCase() === wanted);
  return same ? `${same.name} is already in your list.` : null;
}

/** Reads saved exercises, from this phone or Supabase. Anything malformed is left out. */
export function parseCustomExercises(saved: unknown): CustomExercise[] {
  let list = saved;
  if (typeof saved === "string") {
    try {
      list = JSON.parse(saved);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list.filter(
    (e): e is CustomExercise =>
      typeof e?.id === "string" &&
      isCustom(e.id) &&
      typeof e.name === "string" &&
      MUSCLE_GROUPS.includes(e.muscleGroup) &&
      KINDS.includes(e.kind) &&
      Object.hasOwn(EQUIPMENT, e.equipment),
  );
}
