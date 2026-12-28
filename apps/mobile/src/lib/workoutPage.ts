/** Decides which exercise a workout in progress shows. Plain functions, so they can be tested. */
import type { WorkoutExercise } from "./types";

type Row = Pick<WorkoutExercise, "id"> & { sets: { done: boolean }[] };

/**
 * The first exercise with a set still to do.
 *
 * @param from where to start looking. It goes on from the top after the last one
 * @returns its id, or null if every set is done
 */
export function unfinishedFrom(exercises: readonly Row[], from = 0): string | null {
  return [...exercises.slice(from), ...exercises.slice(0, from)].find((e) => e.sets.some((x) => !x.done))?.id ?? null;
}

/**
 * Where to go after a set was done.
 *
 * It moves on only when a planned exercise is finished, and only to one nobody has started.
 * Going back to a started one took people away from what they had just said: with a half
 * filled bench set, "Face pull 25 kilo, 10 reps" opened bench.
 *
 * @param at the exercise that set belongs to
 * @param extra true if it got more sets than planned, or wasn't planned at all. Each spoken
 *   set then adds one row, so it looks finished every time, but the person is only resting
 */
export function pageAfterSet(exercises: readonly Row[], at: number, extra: boolean): string {
  const row = exercises[at]!;
  if (extra || row.sets.some((x) => !x.done)) return row.id;
  const untouched = exercises.map((e) => (e.sets.some((x) => x.done) ? { ...e, sets: [] } : e));
  return unfinishedFrom(untouched, at + 1) ?? row.id;
}
