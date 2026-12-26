import { toDisplayWeight } from "./format";
import type { Unit } from "./types";

/**
 * The largest numbers a set can hold. They match the checks in
 * supabase/migrations, which refuse a whole workout if one number is higher.
 * Change both together.
 */
const MAX = { weight: 600, reps: 500, seconds: 36_000 } as const;

/** The largest number someone can type in a box, in the unit they see. */
export function maxFor(field: keyof typeof MAX, unit: Unit): number {
  // Rounded down, so the most pounds never turns into more than 600 kg.
  return field === "weight" ? Math.floor(toDisplayWeight(MAX.weight, unit)) : MAX[field];
}
