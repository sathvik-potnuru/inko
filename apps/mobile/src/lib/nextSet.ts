/**
 * What an empty number in a workout stands for. It's shown faintly in the row and
 * saved when the set is ticked.
 *
 * The rows and the store both ask here, so what is saved is always what was on screen.
 */
import type { WorkoutSet } from "./types";

type Numbers = Pick<WorkoutSet, "weightKg" | "reps" | "seconds">;

/**
 * The weight of the set before this one today. A warm-up is lighter than the real
 * sets and a drop set is lighter on purpose, so neither passes its weight on or gets
 * it from a different kind of set.
 */
function weightBefore(sets: readonly WorkoutSet[], index: number): number | null {
  const kind = (s: WorkoutSet) => (s.type === "failure" ? "normal" : s.type);
  const own = kind(sets[index]!);
  if (own === "drop") return null;
  return sets.slice(0, index).reverse().find((s) => s.weightKg !== null && kind(s) === own)?.weightKg ?? null;
}

/**
 * The goal comes first, then last time's set, then today's weight from the set
 * before. Reps never come from the set before: people get fewer as they tire, so
 * Inko asks instead of saving a number nobody did.
 *
 * @param previous last time's sets of this exercise
 */
export function suggestedNumbers(sets: readonly WorkoutSet[], index: number, previous: readonly WorkoutSet[]): Numbers {
  const goal = sets[index]?.goal;
  const last = previous[index];
  return {
    weightKg: goal?.weightKg ?? last?.weightKg ?? (sets[index] ? weightBefore(sets, index) : null),
    reps: goal?.reps ?? last?.reps ?? null,
    seconds: goal?.seconds ?? last?.seconds ?? null,
  };
}
