/** Body and food: what someone wrote down for one day. Private, and never judged as good or bad. */
import { fromDisplayWeight, toDisplayWeight } from "./format";
import { dayKey } from "./stats";
import type { DayLog, Unit } from "./types";

export type DayField = Exclude<keyof DayLog, "id">;

interface Field {
  label: string;
  /** The smallest and largest value the database takes (..._day_logs.sql). */
  min: number;
  max: number;
  step: number;
  decimal: boolean;
  unit: string;
}

export const FIELDS: Record<DayField, Field> = {
  energyKcal: { label: "Calories", min: 0, max: 20_000, step: 50, decimal: false, unit: "kcal" },
  proteinG: { label: "Protein", min: 0, max: 1000, step: 5, decimal: false, unit: "g" },
  waterMl: { label: "Water", min: 0, max: 20_000, step: 250, decimal: false, unit: "ml" },
  weightKg: { label: "Body weight", min: 20, max: 400, step: 0.5, decimal: true, unit: "kg" },
  waistCm: { label: "Waist", min: 30, max: 300, step: 0.5, decimal: true, unit: "cm" },
  fatPercent: { label: "Body fat", min: 1, max: 80, step: 0.5, decimal: true, unit: "%" },
  musclePercent: { label: "Muscle", min: 1, max: 90, step: 0.5, decimal: true, unit: "%" },
};
export const FOOD_FIELDS = ["energyKcal", "proteinG", "waterMl"] as const satisfies DayField[];
export const BODY_FIELDS = ["weightKg", "waistCm", "fatPercent", "musclePercent"] as const satisfies DayField[];
const ALL = Object.keys(FIELDS) as DayField[];

export const emptyDay = (id: string): DayLog => ({ id, weightKg: null, waistCm: null, fatPercent: null, musclePercent: null, energyKcal: null, proteinG: null, waterMl: null });
export const isEmptyDay = (d: DayLog) => ALL.every((f) => d[f] === null);

/** The value as it can be saved. Half-typed numbers, such as the "6" of 64 kg, become null. */
export function clean(field: DayField, value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const { min, max, decimal } = FIELDS[field];
  const digits = !decimal ? 1 : field === "weightKg" ? 100 : 10;
  const rounded = Math.round(value * digits) / digits;
  return rounded < min || rounded > max ? null : rounded;
}

/** Changes one day in the list, newest day first. A day with nothing left in it goes away. */
export function withDay(days: DayLog[], id: string, patch: Partial<Omit<DayLog, "id">>): DayLog[] {
  const next = { ...(days.find((d) => d.id === id) ?? emptyDay(id)) };
  for (const field of ALL) if (patch[field] !== undefined) next[field] = clean(field, patch[field]);
  const others = days.filter((d) => d.id !== id);
  return isEmptyDay(next) ? others : [...others, next].sort((a, b) => b.id.localeCompare(a.id));
}

/** An account's days and this phone's. Where both have a value, the account's stays. */
export function joinDays(cloud: DayLog[], phone: DayLog[]): { days: DayLog[]; changed: string[] } {
  const changed: string[] = [];
  let days = cloud;
  for (const mine of phone) {
    const theirs = cloud.find((d) => d.id === mine.id);
    const missing = Object.fromEntries(ALL.filter((f) => mine[f] !== null && (theirs?.[f] ?? null) === null).map((f) => [f, mine[f]]));
    if (Object.keys(missing).length === 0) continue;
    days = withDay(days, mine.id, missing);
    changed.push(mine.id);
  }
  return { days, changed };
}

/** Adds to what's written down for a day already. */
export const adding = (days: DayLog[], id: string, amounts: Partial<Record<DayField, number>>): Partial<Omit<DayLog, "id">> => {
  const day = days.find((d) => d.id === id);
  return Object.fromEntries(Object.entries(amounts).map(([f, n]) => [f, Math.min(FIELDS[f as DayField].max, (day?.[f as DayField] ?? 0) + n)]));
};

/** The number as the person sees it: pounds for someone who uses them. */
export const shown = (field: DayField, value: number, unit: Unit) => (field === "weightKg" ? toDisplayWeight(value, unit) : value);
export const typed = (field: DayField, value: number, unit: Unit) => (field === "weightKg" ? fromDisplayWeight(value, unit) : value);
export const unitOf = (field: DayField, unit: Unit) => (field === "weightKg" ? unit : FIELDS[field].unit);
export const showWater = (ml: number) => (ml < 1000 ? `${ml} ml` : `${Math.round(ml / 10) / 100} L`);

/** Another day's key, such as yesterday's. */
export function dayFrom(key: string, by: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

export interface BodyTrend {
  latest: number;
  /** The day of the latest one. */
  day: string;
  /** Since the first one shown. Null with only one. */
  change: number | null;
  /** Oldest first, for the chart. */
  points: number[];
}

/** One measurement over the last `span` days. The newest is found however old it is. */
export function bodyTrend(days: DayLog[], field: DayField, span = 90, now = new Date()): BodyTrend | null {
  const has = days.filter((d) => d[field] !== null).sort((a, b) => a.id.localeCompare(b.id));
  const last = has.at(-1);
  if (!last) return null;
  const from = dayFrom(dayKey(now), -span);
  const recent = has.filter((d) => d.id >= from);
  const points = (recent.length ? recent : [last]).map((d) => d[field]!);
  return { latest: last[field]!, day: last.id, change: points.length > 1 ? points.at(-1)! - points[0]! : null, points };
}

/**
 * True if this Supabase project doesn't have the table yet (..._day_logs.sql). Someone
 * must still be able to sign in and save workouts then.
 */
export const noTableYet = (error: { code?: string } | null) => error?.code === "PGRST205" || error?.code === "42P01";

const COLUMN: Record<DayField, string> = {
  weightKg: "weight_kg",
  waistCm: "waist_cm",
  fatPercent: "fat_percent",
  musclePercent: "muscle_percent",
  energyKcal: "energy_kcal",
  proteinG: "protein_g",
  waterMl: "water_ml",
};
/** For the phone's database and Supabase, which use the same names. */
export const dayColumns = (d: DayLog) => Object.fromEntries(ALL.map((f) => [COLUMN[f], d[f]])) as Record<string, number | null>;
export type DayRow = { day: string } & Record<string, unknown>;
export const DAY_COLUMNS = ALL.map((f) => COLUMN[f]);
export const dayFromRow = (row: DayRow): DayLog => ({
  ...emptyDay(row.day),
  // Supabase may send a decimal as text.
  ...Object.fromEntries(ALL.map((f) => [f, row[COLUMN[f]] == null ? null : clean(f, Number(row[COLUMN[f]]))])),
});
