/**
 * Which page the workout screen shows after the workout changes.
 *
 * Plain functions, so the rules can be tested without a screen.
 */
import { hasGoal } from "./goals";
import type { WorkoutExercise } from "./types";

/** The page after the last exercise, for adding one or finishing. */
export const ADD = "add";

/** Ticked and total sets of each exercise, by its row id, and whether a routine or plan set them. */
export type SetCounts = Map<string, { done: number; total: number; planned: boolean }>;

export function setCounts(list: WorkoutExercise[]): SetCounts {
  return new Map(
    list.map((e) => [e.id, { done: e.sets.filter((x) => x.done).length, total: e.sets.length, planned: e.sets.some((x) => hasGoal(x.goal)) }]),
  );
}

/** The first exercise with a set left, starting at `from` and going round. ADD if there's none. */
export function firstUnfinished(list: WorkoutExercise[], from = 0): string {
  return [...list.slice(from), ...list.slice(0, from)].find((e) => e.sets.some((x) => !x.done))?.id ?? ADD;
}

/**
 * Where to go after a change, or null to stay.
 *
 * It moves on only when the last set a routine or plan set out was just done.
 * Sets with no goal weren't planned: voice adds them for a new exercise or on
 * top of full rows, and touch adds them with Add set. The person may do more, so
 * it stays there. "Lateral raise 12 kilo", then "16 reps" once went to the last
 * page. An exercise that was just added is shown.
 *
 * @param before the counts before the change
 * @param list the exercises after it
 */
export function pageAfterChange(before: SetCounts, list: WorkoutExercise[]): string | null {
  const now = setCounts(list);
  const logged = list.findIndex((e) => now.get(e.id)!.done > (before.get(e.id)?.done ?? 0));
  if (logged >= 0) {
    const id = list[logged]!.id;
    const was = before.get(id);
    const is = now.get(id)!;
    const planDone = was !== undefined && is.planned && was.total === is.total && is.done === is.total;
    return planDone ? firstUnfinished(list, logged + 1) : id;
  }
  return list.find((e) => !before.has(e.id))?.id ?? null;
}
