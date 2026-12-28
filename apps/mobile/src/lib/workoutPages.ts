/**
 * Which page the workout screen shows after the workout changes.
 *
 * Plain functions, so the rules can be tested without a screen.
 */
import { hasGoal } from "./goals";
import type { WorkoutExercise } from "./types";

/** The page after the last exercise, for adding one or finishing. */
export const ADD = "add";

/** What to remember about each exercise, by its row id, to see what a change did. */
export type SetCounts = Map<
  string,
  {
    done: number;
    total: number;
    /** A routine or plan set its sets out. */
    planned: boolean;
    /** It was added, or got more sets than planned, since the workout was opened. */
    extra: boolean;
  }
>;

/** @param before the last counts, or null when the screen opens */
export function setCounts(list: WorkoutExercise[], before: SetCounts | null = null): SetCounts {
  return new Map(
    list.map((e) => {
      const was = before?.get(e.id);
      const extra = before !== null && (was === undefined || was.extra || e.sets.length > was.total);
      return [e.id, { done: e.sets.filter((x) => x.done).length, total: e.sets.length, planned: e.sets.some((x) => hasGoal(x.goal)), extra }];
    }),
  );
}

/** Where a workout opens: the first exercise with a set left, or the last one if all are done. */
export function firstPage(list: WorkoutExercise[]): string {
  return (list.find((e) => e.sets.some((x) => !x.done)) ?? list.at(-1))?.id ?? ADD;
}

/**
 * Where to go after a change, or null to stay.
 *
 * It moves on only when the last planned set of an exercise was just done, and only to an
 * exercise nobody has started. Sets with no goal weren't planned: voice adds them, and the
 * person may do more. After those it stays, because they are resting.
 *
 * It never goes back to a started exercise. With a half-filled bench set, "Face pull
 * 25 kilo, 10 reps" once opened bench. If nothing is left to start, it stays too, so people
 * see what they just did instead of the page for adding an exercise.
 *
 * @param before the counts before the change
 * @param list the exercises after it
 */
export function pageAfterChange(before: SetCounts, list: WorkoutExercise[]): string | null {
  const now = setCounts(list, before);
  const logged = list.findIndex((e) => now.get(e.id)!.done > (before.get(e.id)?.done ?? 0));
  if (logged < 0) return list.find((e) => !before.has(e.id))?.id ?? null;
  const { id } = list[logged]!;
  const is = now.get(id)!;
  if (is.extra || !is.planned || is.done < is.total) return id;
  const after = [...list.slice(logged + 1), ...list.slice(0, logged)];
  return after.find((e) => e.sets.length > 0 && now.get(e.id)!.done === 0)?.id ?? id;
}
