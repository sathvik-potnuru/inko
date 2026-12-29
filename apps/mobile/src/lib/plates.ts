/**
 * Which plates to put on the bar for a weight, and what to paint them. There's
 * no React Native in here, so the tests can run it directly.
 */
import type { MuscleGroup } from "@inko/shared";
import { equipmentOf } from "./equipment";
import { exerciseById } from "./exercises";
import { dayKey, doneSets, finished, weekDays } from "./stats";
import type { Routine, Unit, Workout } from "./types";

export type PlatePaint = "red" | "blue" | "yellow" | "green" | "white" | "black" | "steel";
export interface GymPlate {
  weight: number;
  paint: PlatePaint;
  /** Its height compared with the largest plate. */
  size: number;
}

/** What most gyms have, heaviest first. The colours are the ones used in competitions. */
const PLATES: Record<Unit, readonly GymPlate[]> = {
  kg: [
    { weight: 25, paint: "red", size: 1 },
    { weight: 20, paint: "blue", size: 1 },
    { weight: 15, paint: "yellow", size: 0.88 },
    { weight: 10, paint: "green", size: 0.76 },
    { weight: 5, paint: "white", size: 0.58 },
    { weight: 2.5, paint: "black", size: 0.48 },
    { weight: 1.25, paint: "steel", size: 0.4 },
  ],
  lb: [
    { weight: 45, paint: "blue", size: 1 },
    { weight: 35, paint: "yellow", size: 0.88 },
    { weight: 25, paint: "green", size: 0.76 },
    { weight: 10, paint: "white", size: 0.58 },
    { weight: 5, paint: "black", size: 0.48 },
    { weight: 2.5, paint: "steel", size: 0.4 },
  ],
};
const BAR: Record<Unit, number> = { kg: 20, lb: 45 };
/** More than this doesn't fit on a real bar either. */
const MOST = 9;

/** Barbell exercises whose bar doesn't weigh 20 kg. */
const OTHER_BARS = new Set(["trap_bar_deadlift"]);

export interface Loaded {
  bar: number;
  /** One side, from the inside out. */
  side: GymPlate[];
}

/**
 * The plates for one side of the bar.
 *
 * @param weight the whole weight, bar included, in `unit`
 * @returns null when it isn't done with a 20 kg (45 lb) bar, or can't be made with these plates.
 * Showing nearly the right plates would be worse than showing none.
 */
export function platesFor(exerciseId: string, weight: number | null, unit: Unit): Loaded | null {
  if (weight === null || equipmentOf(exerciseId) !== "barbell" || OTHER_BARS.has(exerciseId)) return null;
  const bar = BAR[unit];
  let left = (weight - bar) / 2;
  if (left < 0) return null;
  const side: GymPlate[] = [];
  for (const p of PLATES[unit]) {
    while (left >= p.weight - 0.001) {
      side.push(p);
      left -= p.weight;
    }
  }
  return left > 0.001 || side.length > MOST ? null : { bar, side };
}

/** The muscle with the most sets. Null for a list without exercises. */
function mainMuscle(list: readonly { exerciseId: string; sets: number }[]): MuscleGroup | null {
  const sets = new Map<MuscleGroup, number>();
  for (const e of list) {
    const muscle = exerciseById(e.exerciseId).muscleGroup;
    sets.set(muscle, (sets.get(muscle) ?? 0) + e.sets);
  }
  return [...sets].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** What a routine is mostly for: its poster is painted in that muscle's colour. */
export const routineMuscle = (r: Routine) => mainMuscle(r.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: Math.max(1, e.sets.length) })));

/** This week's training days, oldest first, each with the muscle trained most that day. */
export function weekPlates(workouts: Workout[], now = new Date()) {
  const done = finished(workouts);
  return weekDays(workouts, now)
    .filter((d) => d.done)
    .map((d) => {
      const exercises = done.filter((w) => dayKey(w.startedAt) === d.key).flatMap((w) => w.exercises);
      return { key: d.key, name: d.name, letter: d.letter, muscle: mainMuscle(exercises.map((e) => ({ exerciseId: e.exerciseId, sets: doneSets(e.sets).length }))) };
    });
}
