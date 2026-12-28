/**
 * Goals for sets: what the person planned, next to what they did.
 *
 * A goal is copied from the routine when a workout starts, or set by hand on
 * any set. It never changes when the set is done, so the two can be compared.
 */
import { exerciseKind } from "./exercises";
import { formatNumber, formatSeconds, toDisplayWeight } from "./format";
import type { SetGoal, Unit, Workout, WorkoutSet } from "./types";

export const hasGoal = (goal: SetGoal | null | undefined): goal is SetGoal =>
  !!goal && (goal.weightKg !== null || goal.reps !== null || goal.seconds !== null);

/** "60 kg × 8", "8 reps" or "45s", with only the parts that were planned. */
export function goalText(goal: SetGoal, exerciseId: string, unit: Unit): string {
  if (exerciseKind(exerciseId) === "duration") return formatSeconds(goal.seconds ?? 0);
  const weight = goal.weightKg === null ? "" : `${formatNumber(toDisplayWeight(goal.weightKg, unit))} ${unit}`;
  const reps = goal.reps === null ? "" : weight ? `${goal.reps}` : `${goal.reps} ${goal.reps === 1 ? "rep" : "reps"}`;
  return [weight, reps].filter(Boolean).join(" × ");
}

/** "Goal reached", or what was missing: "2 reps and 5 kg short". */
export function resultText(result: GoalResult, unit: Unit): string {
  if (result.met) return "Goal reached";
  const missing = [
    result.repsShort ? `${result.repsShort} ${result.repsShort === 1 ? "rep" : "reps"}` : "",
    result.kgShort ? `${formatNumber(toDisplayWeight(result.kgShort, unit))} ${unit}` : "",
    result.secondsShort ? formatSeconds(result.secondsShort) : "",
  ].filter(Boolean);
  return `${missing.join(" and ")} short`;
}

export interface GoalResult {
  met: boolean;
  /** How much was missing. 0 when that part was reached or had no goal. */
  repsShort: number;
  kgShort: number;
  secondsShort: number;
}

const short = (goal: number | null, did: number | null) => (goal === null ? 0 : Math.max(0, goal - (did ?? 0)));

/** @returns null if the set isn't done or had no goal */
export function goalResult(set: WorkoutSet): GoalResult | null {
  if (!set.done || !hasGoal(set.goal)) return null;
  const repsShort = short(set.goal.reps, set.reps);
  const kgShort = short(set.goal.weightKg, set.weightKg);
  const secondsShort = short(set.goal.seconds, set.seconds);
  return { met: repsShort + kgShort + secondsShort === 0, repsShort, kgShort, secondsShort };
}

export interface WorkoutGoals {
  planned: number;
  done: number;
  met: number;
}

/**
 * Finishing a workout drops the sets that weren't done, so a finished one keeps
 * the planned number in `goalSets`.
 *
 * @returns null if nothing in this workout had a goal
 */
export function workoutGoals(workout: Workout): WorkoutGoals | null {
  const sets = workout.exercises.flatMap((e) => e.sets).filter((s) => hasGoal(s.goal));
  const planned = workout.goalSets ?? sets.length;
  if (planned === 0) return null;
  const results = sets.map(goalResult).filter((r) => r !== null);
  return { planned, done: results.length, met: results.filter((r) => r.met).length };
}
