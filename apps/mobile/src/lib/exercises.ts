import { EXERCISES, type Exercise, type ExerciseKind, type MuscleGroup } from "@inko/shared";

export const MUSCLE_GROUPS: readonly MuscleGroup[] = ["chest", "back", "legs", "shoulders", "arms", "core"];

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  chest: "Chest",
  back: "Back",
  legs: "Legs",
  shoulders: "Shoulders",
  arms: "Arms",
  core: "Core",
};

const BY_ID = new Map<string, Exercise>(EXERCISES.map((e) => [e.id, e]));

/** Finds an exercise. An unknown id still gets a readable stand-in, so old data never crashes a screen. */
export function exerciseById(id: string): Exercise {
  return BY_ID.get(id) ?? { id, name: id.replace(/_/g, " "), muscleGroup: "core", aliases: [] };
}

export function exerciseKind(id: string): ExerciseKind {
  return exerciseById(id).kind ?? "weight_reps";
}

export function searchExercises(query: string, muscle: MuscleGroup | null): Exercise[] {
  const q = query.trim().toLowerCase();
  return EXERCISES.filter((e) => {
    if (muscle && e.muscleGroup !== muscle) return false;
    if (!q) return true;
    return e.name.toLowerCase().includes(q) || e.aliases.some((a) => a.toLowerCase().includes(q));
  });
}
