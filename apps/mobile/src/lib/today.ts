/**
 * What to train today, for someone without a plan. Fixed rules, not AI: the
 * routine whose muscles have rested longest. An uploaded plan always comes first
 * (PlanCard), so this is only asked without one.
 */
import type { MuscleGroup } from "@inko/shared";
import { exerciseById, MUSCLE_LABEL } from "./exercises";
import { areaList, injuriesHit, type BodyArea } from "./injuries";
import { dayKey, doneSets, finished } from "./stats";
import type { Routine, Workout } from "./types";

export interface TodaySuggestion {
  routine: Routine;
  /** Why this one, such as "You last trained legs 9 days ago." */
  reason: string;
  /** Exercises left out because they load an injury. */
  leftOut: string[];
  /** Something was already logged today, so this is for the next time. */
  doneToday: boolean;
}

/** Longer than this makes no difference, so one forgotten muscle doesn't win for ever. */
const MOST_DAYS = 14;
/** A muscle with less of the routine than this isn't what the routine is for. */
const MAIN_SHARE = 0.25;

/** Whole training days between two moments. */
function daysBetween(from: string, to: Date): number {
  const noon = (key: string) => Date.parse(`${key}T12:00:00Z`);
  return Math.round((noon(dayKey(to)) - noon(dayKey(from))) / 86_400_000);
}

const ago = (days: number) => (days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);

/** @returns null if there is no routine that can be done */
export function suggestToday(routines: readonly Routine[], workouts: Workout[], injuries: readonly BodyArea[], now = new Date()): TodaySuggestion | null {
  const done = finished(workouts);
  /** Days since each muscle was trained. Missing if it never was. */
  const rested = new Map<MuscleGroup, number>();
  for (const w of done) {
    const days = daysBetween(w.startedAt, now);
    for (const e of w.exercises) {
      if (doneSets(e.sets).length === 0) continue;
      const muscle = exerciseById(e.exerciseId).muscleGroup;
      rested.set(muscle, Math.min(days, rested.get(muscle) ?? Infinity));
    }
  }
  const lastDone = (r: Routine) => done.reduce((latest, w) => (w.routineId === r.id && w.startedAt > latest ? w.startedAt : latest), "");

  const options = routines.flatMap((routine) => {
    const safe = routine.exercises.filter((e) => injuriesHit(e.exerciseId, injuries).length === 0);
    if (safe.length === 0) return [];
    const sets = new Map<MuscleGroup, number>();
    for (const e of safe) {
      const muscle = exerciseById(e.exerciseId).muscleGroup;
      sets.set(muscle, (sets.get(muscle) ?? 0) + Math.max(1, e.sets.length));
    }
    const total = [...sets.values()].reduce((a, b) => a + b, 0);
    const score = [...sets].reduce((sum, [m, n]) => sum + (n / total) * Math.min(MOST_DAYS, rested.get(m) ?? MOST_DAYS), 0);
    const leftOut = routine.exercises.filter((e) => !safe.includes(e)).map((e) => e.exerciseId);
    // The reason names a muscle the routine is really for, the one that waited longest.
    const main = [...sets].filter(([, n]) => n / total >= MAIN_SHARE);
    const [muscle] = (main.length ? main : [...sets]).sort((a, b) => (rested.get(b[0]) ?? Infinity) - (rested.get(a[0]) ?? Infinity) || b[1] - a[1])[0]!;
    return { routine, score, leftOut, share: leftOut.length / routine.exercises.length, muscle, last: lastDone(routine) };
  });
  // A routine that would lose half its exercises comes after the others.
  const best = options.sort((a, b) => Number(a.share >= 0.5) - Number(b.share >= 0.5) || b.score - a.score || a.last.localeCompare(b.last))[0];
  if (!best) return null;

  const days = rested.get(best.muscle);
  const name = MUSCLE_LABEL[best.muscle].toLowerCase();
  const why = done.length === 0 ? "A good one to start with." : days === undefined ? `You haven't trained ${name} yet.` : `You last trained ${name} ${ago(days)}.`;
  const areas = injuries.filter((a) => best.leftOut.some((id) => injuriesHit(id, [a]).length > 0));
  const without = best.leftOut.length ? ` Without ${best.leftOut.map((id) => exerciseById(id).name).join(", ")}, to go easy on your ${areaList(areas)}.` : "";
  return { routine: best.routine, reason: why + without, leftOut: best.leftOut, doneToday: done.some((w) => dayKey(w.startedAt) === dayKey(now)) };
}
