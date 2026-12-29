/**
 * Which plates to put on the bar for a weight, and what to paint them. There's
 * no React Native in here, so the tests can run it directly.
 */
import type { MuscleGroup } from "@inko/shared";
import { equipmentOf } from "./equipment";
import { exerciseById } from "./exercises";
import type { Routine, Unit } from "./types";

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

/** No muscle has more than this part of the sets in a whole-body workout. */
const MOSTLY = 1 / 3;

/**
 * What a workout is mostly for, which decides its paint: its main muscle, or
 * "full" when the sets are spread over the body. Without "full", Calisthenics
 * looked like a back day because back had a few more sets than the rest.
 */
export function mostlyFor(muscles: readonly { muscle: MuscleGroup; sets: number }[]): MuscleGroup | "full" | null {
  const all = muscles.reduce((n, m) => n + m.sets, 0);
  const top = muscles.reduce<(typeof muscles)[number] | null>((best, m) => (best && best.sets >= m.sets ? best : m), null);
  return !top ? null : top.sets > all * MOSTLY ? top.muscle : "full";
}

/** The same for a saved routine. An exercise without sets yet counts as one. */
export function routinePaint(r: Routine) {
  const sets = new Map<MuscleGroup, number>();
  for (const e of r.exercises) {
    const muscle = exerciseById(e.exerciseId).muscleGroup;
    sets.set(muscle, (sets.get(muscle) ?? 0) + Math.max(1, e.sets.length));
  }
  return mostlyFor([...sets].map(([muscle, n]) => ({ muscle, sets: n })));
}

/** The week's plates from the inside out. All seven differ, so two days never look the same. */
export const WEEK_PAINT: readonly PlatePaint[] = ["blue", "yellow", "red", "green", "white", "black", "steel"];
