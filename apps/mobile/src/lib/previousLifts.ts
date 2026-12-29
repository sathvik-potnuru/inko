import { formatNumber, formatSeconds, toDisplayWeight } from "./format";
import type { Unit, Workout } from "./types";

/** The best finished set of each exercise in a workout, in the order they were done. Warm-ups don't count. */
export function bestLifts(workout: Workout, unit: Unit): { id: string; exerciseId: string; best: string }[] {
  return workout.exercises.flatMap((e) => {
    const best = e.sets
      .filter((x) => x.done && x.type !== "warmup")
      .sort((a, b) => (b.weightKg ?? 0) - (a.weightKg ?? 0) || (b.reps ?? 0) - (a.reps ?? 0) || (b.seconds ?? 0) - (a.seconds ?? 0))[0];
    if (!best) return [];
    const text = best.weightKg ? `${formatNumber(toDisplayWeight(best.weightKg, unit))} ${unit} × ${best.reps ?? 0}` : best.seconds ? formatSeconds(best.seconds) : `${best.reps ?? 0} reps`;
    return [{ id: e.id, exerciseId: e.exerciseId, best: text }];
  });
}
