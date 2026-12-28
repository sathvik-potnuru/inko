import { exerciseKind, inMinutes } from "./exercises";
import { formatNumber, toDisplayWeight } from "./format";
import { suggestedNumbers } from "./nextSet";
import { previousSets } from "./stats";
import type { Unit, Workout, WorkoutExercise } from "./types";

/**
 * The next set to do, for the large view in hands-free. Its numbers are what's
 * typed in the row, then what an empty box stands for (nextSet.ts).
 *
 * @returns number 0 when every set is done
 */
export function nextUp(exercise: WorkoutExercise, workouts: Workout[], unit: Unit): { number: number; total: number; values: { value: string; unit: string }[] } {
  const total = exercise.sets.length;
  const index = exercise.sets.findIndex((x) => !x.done);
  const set = exercise.sets[index];
  if (!set) return { number: 0, total, values: [] };
  const hint = suggestedNumbers(exercise.sets, index, previousSets(workouts, exercise.exerciseId));
  const kind = exerciseKind(exercise.exerciseId);
  const values: { value: string; unit: string }[] = [];
  const add = (value: number | null | undefined, name: string) => {
    if (value) values.push({ value: formatNumber(value), unit: name });
  };
  if (kind === "duration") {
    const seconds = set.seconds ?? hint.seconds;
    if (inMinutes(exercise.exerciseId)) add(seconds && seconds / 60, "min");
    else add(seconds, "seconds");
  }
  else {
    const kg = set.weightKg ?? hint.weightKg;
    if (kind !== "reps") add(kg ? toDisplayWeight(kg, unit) : null, unit);
    add(set.reps ?? hint.reps, "reps");
  }
  return { number: index + 1, total, values };
}
