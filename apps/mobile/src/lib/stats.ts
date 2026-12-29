/**
 * Every number the app shows about training: volume, PRs, streaks, charts.
 * Plain functions over the saved workouts, so they are easy to test. The rules
 * come from CONTEXT.md and INKO_BUILD_PLAN.md section 10.
 */
import { EXERCISES, type Exercise, type MuscleGroup } from "@inko/shared";
import { MUSCLE_GROUPS, allExercises, exerciseById, exerciseKind } from "./exercises";
import { formatSeconds, formatWeight } from "./format";
import type { Unit, Workout, WorkoutSet } from "./types";

const DAY_MS = 86_400_000;
/** A day ends at 4 AM, so a late-night workout counts for the day it started. */
const DAY_ENDS_AT_HOUR = 4;

function shifted(iso: string | Date): Date {
  const t = typeof iso === "string" ? new Date(iso).getTime() : iso.getTime();
  return new Date(t - DAY_ENDS_AT_HOUR * 3_600_000);
}

function keyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The training day a moment belongs to, as "2026-12-26". */
export function dayKey(iso: string | Date): string {
  return keyOf(shifted(iso));
}

/** Midnight on the Monday of the training week a moment belongs to. */
export function weekStart(iso: string | Date): Date {
  const d = shifted(iso);
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

/** The Monday of the training week a moment belongs to, as "2026-12-21". */
export function weekKey(iso: string | Date): string {
  return keyOf(weekStart(iso));
}

/** A set counts once it's ticked. */
export function doneSets(sets: WorkoutSet[]): WorkoutSet[] {
  return sets.filter((s) => s.done);
}

/** Sets that count for PRs: ticked, and not warm-ups. */
function workingSets(sets: WorkoutSet[]): WorkoutSet[] {
  return sets.filter((s) => s.done && s.type !== "warmup");
}

export function setVolume(s: WorkoutSet): number {
  return (s.weightKg ?? 0) * (s.reps ?? 0);
}

export function workoutVolume(w: Workout): number {
  return w.exercises.reduce((sum, e) => sum + doneSets(e.sets).reduce((v, s) => v + setVolume(s), 0), 0);
}

export function workoutSetCount(w: Workout): number {
  return w.exercises.reduce((n, e) => n + doneSets(e.sets).length, 0);
}

export function workoutDurationSeconds(w: Workout, now = Date.now()): number {
  const end = w.endedAt ? new Date(w.endedAt).getTime() : now;
  return Math.max(0, (end - new Date(w.startedAt).getTime()) / 1000);
}

/** weight × (1 + reps / 30), only for 1 to 12 reps. Always shown as "estimated". */
export function estimatedMax(weightKg: number | null, reps: number | null): number | null {
  if (!weightKg || !reps || reps < 1 || reps > 12) return null;
  return weightKg * (1 + reps / 30);
}

/** Workouts that include an exercise, newest first, with only its ticked sets. */
export function exerciseHistory(workouts: Workout[], exerciseId: string) {
  return workouts
    .filter((w) => w.endedAt)
    .map((w) => ({
      workout: w,
      sets: w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => doneSets(e.sets)),
    }))
    .filter((h) => h.sets.length > 0)
    .sort((a, b) => b.workout.startedAt.localeCompare(a.workout.startedAt));
}

/** The sets from the last time this exercise was done, for the "Previous" column. */
export function previousSets(workouts: Workout[], exerciseId: string): WorkoutSet[] {
  return exerciseHistory(workouts, exerciseId)[0]?.sets ?? [];
}

export interface Bests {
  heaviestKg: number | null;
  bestEstimatedMaxKg: number | null;
  bestSetVolumeKg: number | null;
  mostReps: number | null;
  longestSeconds: number | null;
}

export function bestsOf(sets: WorkoutSet[]): Bests {
  const best = (values: (number | null)[]) => {
    const real = values.filter((v): v is number => v !== null && v > 0);
    return real.length ? Math.max(...real) : null;
  };
  const working = workingSets(sets);
  return {
    heaviestKg: best(working.map((s) => s.weightKg)),
    bestEstimatedMaxKg: best(working.map((s) => estimatedMax(s.weightKg, s.reps))),
    bestSetVolumeKg: best(working.map((s) => (s.weightKg && s.reps ? setVolume(s) : null))),
    mostReps: best(working.map((s) => s.reps)),
    longestSeconds: best(working.map((s) => s.seconds)),
  };
}

export function exerciseBests(workouts: Workout[], exerciseId: string): Bests {
  return bestsOf(exerciseHistory(workouts, exerciseId).flatMap((h) => h.sets));
}

export type PrKind = "heaviest" | "estimated_max" | "set_volume" | "most_reps" | "longest";

export interface PersonalRecord {
  exerciseId: string;
  kind: PrKind;
  /** kg for weights, reps for most_reps, seconds for longest. */
  value: number;
  workoutId: string;
  at: string;
}

export const PR_LABEL: Record<PrKind, string> = {
  heaviest: "Heaviest weight",
  estimated_max: "Best estimated max",
  set_volume: "Best set volume",
  most_reps: "Most reps",
  longest: "Longest time",
};

export function formatPR(pr: PersonalRecord, unit: Unit): string {
  if (pr.kind === "most_reps") return `${pr.value} reps`;
  if (pr.kind === "longest") return formatSeconds(pr.value);
  return formatWeight(pr.value, unit);
}

const PR_FIELDS: [PrKind, keyof Bests][] = [
  ["heaviest", "heaviestKg"],
  ["estimated_max", "bestEstimatedMaxKg"],
  ["set_volume", "bestSetVolumeKg"],
  ["most_reps", "mostReps"],
  ["longest", "longestSeconds"],
];

/**
 * PRs set in one workout: better than every earlier workout with that
 * exercise. The first time you do an exercise sets no PR, and equal is not a PR.
 * Most reps only counts for exercises without weight, so it doesn't reward
 * going lighter.
 */
export function workoutPRs(workout: Workout, allWorkouts: Workout[]): PersonalRecord[] {
  const earlier = allWorkouts.filter((w) => w.id !== workout.id && w.endedAt && w.startedAt < workout.startedAt);
  return recordsIn(workout, (exerciseId) => {
    const before = exerciseHistory(earlier, exerciseId).flatMap((h) => h.sets);
    return workingSets(before).length > 0 ? bestsOf(before) : undefined;
  });
}

/** @param before the bests of an exercise until this workout, or undefined if it's the first time */
function recordsIn(workout: Workout, before: (exerciseId: string) => Bests | undefined): PersonalRecord[] {
  const records: PersonalRecord[] = [];
  for (const [exerciseId, sets] of setsByExercise(workout)) {
    const then = before(exerciseId);
    if (!then) continue;
    const kind = exerciseKind(exerciseId);
    const now = bestsOf(sets);

    for (const [prKind, field] of PR_FIELDS) {
      if (prKind === "most_reps" && kind !== "reps") continue;
      if (prKind !== "most_reps" && prKind !== "longest" && kind !== "weight_reps") continue;
      if (prKind === "longest" && kind !== "duration") continue;
      const value = now[field];
      const previous = then[field];
      if (value !== null && (previous === null || value > previous + 1e-9)) {
        records.push({ exerciseId, kind: prKind, value, workoutId: workout.id, at: workout.startedAt });
      }
    }
  }
  return records;
}

function setsByExercise(workout: Workout): Map<string, WorkoutSet[]> {
  const sets = new Map<string, WorkoutSet[]>();
  for (const e of workout.exercises) sets.set(e.exerciseId, [...(sets.get(e.exerciseId) ?? []), ...e.sets]);
  return sets;
}

/**
 * Every PR ever set, newest first. The same as `workoutPRs` for each workout, but
 * it goes through them once and remembers the bests so far. Comparing each one
 * with all earlier ones took 9 seconds for 5 years of training.
 */
export function allPRs(workouts: Workout[]): PersonalRecord[] {
  const done = finished(workouts);
  const oldestFirst = [...done].sort((a, b) => (a.startedAt < b.startedAt ? -1 : a.startedAt > b.startedAt ? 1 : 0));
  const bests = new Map<string, Bests>();
  const found = new Map<Workout, PersonalRecord[]>();
  for (let i = 0; i < oldestFirst.length; ) {
    // Workouts that started at the same moment aren't earlier than each other.
    let end = i;
    while (oldestFirst[end]?.startedAt === oldestFirst[i]!.startedAt) end++;
    const together = oldestFirst.slice(i, end);
    for (const w of together) found.set(w, recordsIn(w, (id) => bests.get(id)));
    for (const w of together) {
      for (const [id, sets] of setsByExercise(w)) {
        if (workingSets(sets).length === 0) continue;
        const now = bestsOf(sets);
        const then = bests.get(id);
        if (then) for (const field of Object.keys(now) as (keyof Bests)[]) now[field] = higher(now[field], then[field]);
        bests.set(id, now);
      }
    }
    i = end;
  }
  return done.flatMap((w) => found.get(w)!).sort((a, b) => b.at.localeCompare(a.at));
}

const higher = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.max(a, b));

export function finished(workouts: Workout[]): Workout[] {
  return workouts.filter((w) => w.endedAt);
}

/** Training days, as dayKey strings. */
export function trainedDays(workouts: Workout[]): Set<string> {
  return new Set(finished(workouts).map((w) => dayKey(w.startedAt)));
}

const musclesIn = (workouts: Workout[]) =>
  MUSCLE_GROUPS.map((muscle) => ({ muscle, sets: workouts.reduce((n, w) => n + muscleSets(w, muscle), 0) }))
    .filter((m) => m.sets > 0)
    .sort((a, b) => b.sets - a.sets);

export interface MonthDay {
  key: string;
  /** The workouts finished that day. Empty for a day without one. */
  names: string[];
  sets: number;
  /** The muscles trained, most sets first. */
  muscles: { muscle: MuscleGroup; sets: number }[];
}

/**
 * A month as the calendar shows it: weeks from Monday, with null for days of another month.
 * A week's `trained` counts all its days, also those in the next or last month, like the weekly goal does.
 */
export function monthOf(workouts: Workout[], year: number, month: number) {
  const byDay = new Map<string, Workout[]>();
  for (const w of finished(workouts)) {
    const key = dayKey(w.startedAt);
    byDay.set(key, [...(byDay.get(key) ?? []), w]);
  }
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const at = (day: number) => dayKey(new Date(year, month, day, 12));
  const weeks = Array.from({ length: Math.ceil((lead + length) / 7) }, (_, i) => {
    const monday = 1 - lead + i * 7;
    const numbers = Array.from({ length: 7 }, (_, d) => monday + d);
    return {
      key: at(monday),
      trained: numbers.filter((n) => byDay.has(at(n))).length,
      days: numbers.map((n): MonthDay | null => {
        if (n < 1 || n > length) return null;
        const done = byDay.get(at(n)) ?? [];
        return { key: at(n), names: done.map((w) => w.name), sets: done.reduce((t, w) => t + workoutSetCount(w), 0), muscles: musclesIn(done) };
      }),
    };
  });
  const days = weeks.flatMap((w) => w.days).filter((d) => d !== null);
  return {
    weeks,
    trained: days.filter((d) => d.names.length).length,
    muscles: musclesIn(days.flatMap((d) => byDay.get(d.key) ?? [])),
    volumeKg: days.reduce((t, d) => t + (byDay.get(d.key) ?? []).reduce((v, w) => v + workoutVolume(w), 0), 0),
  };
}

/** Days trained in the week that contains `now`. */
export function daysThisWeek(workouts: Workout[], now = new Date()): number {
  const thisWeek = weekKey(now);
  return [...trainedDays(workouts)].filter((d) => weekKey(new Date(`${d}T12:00:00`)) === thisWeek).length;
}

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** This week's seven days, Monday first, and which ones were trained. */
export function weekDays(workouts: Workout[], now = new Date()) {
  const trained = trainedDays(workouts);
  const today = dayKey(now);
  const monday = weekStart(now);
  return DAY_NAMES.map((name, i) => {
    const key = dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 12));
    return { name, letter: name.charAt(0), key, done: trained.has(key), today: key === today };
  });
}

/**
 * Weeks in a row that met the weekly goal. The current week counts once it's
 * met; until then it doesn't break the streak.
 */
export function weekStreak(workouts: Workout[], goal: number, now = new Date()): number {
  const perWeek = new Map<string, number>();
  for (const d of trainedDays(workouts)) {
    const k = weekKey(new Date(`${d}T12:00:00`));
    perWeek.set(k, (perWeek.get(k) ?? 0) + 1);
  }
  const cursor = weekStart(now);
  let streak = (perWeek.get(keyOf(cursor)) ?? 0) >= goal ? 1 : 0;
  for (;;) {
    cursor.setDate(cursor.getDate() - 7);
    if ((perWeek.get(keyOf(cursor)) ?? 0) >= goal) streak++;
    else break;
  }
  return streak;
}

/** What to do to start a streak, or null if there is one. A blank there looked like lost data. */
export function streakHint(streak: number, daysDone: number, goal: number): string | null {
  if (streak > 0) return null;
  const left = Math.max(1, goal - daysDone);
  return `${left} more ${left === 1 ? "day" : "days"} to start a streak`;
}

/**
 * Volume, workouts and ticked sets for each of the last `weeks` weeks, oldest first.
 *
 * @param muscle counts only the sets for this muscle
 */
export function weeklyTotals(workouts: Workout[], weeks = 8, now = new Date(), muscle?: MuscleGroup) {
  const start = weekStart(now);
  return Array.from({ length: weeks }, (_, i) => {
    const from = new Date(start);
    from.setDate(from.getDate() - 7 * (weeks - 1 - i));
    const key = keyOf(from);
    const inWeek = workoutsWhere(workouts, { week: key, muscle });
    return {
      key,
      weekStart: from,
      sets: inWeek.reduce((n, w) => n + muscleSets(w, muscle), 0),
      volumeKg: inWeek.reduce((v, w) => v + workoutVolume(w), 0),
      workouts: inWeek.length,
    };
  });
}

/** Ticked sets in one workout, for one muscle or for all of them. */
export function muscleSets(w: Workout, muscle?: MuscleGroup): number {
  return w.exercises.reduce((n, e) => n + (!muscle || exerciseById(e.exerciseId).muscleGroup === muscle ? doneSets(e.sets).length : 0), 0);
}

export interface WorkoutFilter {
  /** A training day, like "2026-12-26". */
  day?: string;
  /** The Monday of a week, like "2026-12-21". */
  week?: string;
  /** Only workouts with a ticked set for this muscle. */
  muscle?: MuscleGroup;
}

/** Finished workouts that match every part of the filter, in the order they came. */
export function workoutsWhere(workouts: Workout[], { day, week, muscle }: WorkoutFilter): Workout[] {
  return finished(workouts).filter(
    (w) => (!day || dayKey(w.startedAt) === day) && (!week || weekKey(w.startedAt) === week) && (!muscle || muscleSets(w, muscle) > 0),
  );
}

export interface DoneExercise {
  exerciseId: string;
  /** How many workouts had it. */
  workouts: number;
  lastAt: string;
}

/**
 * The exercises someone really did, the most often done first. Exercises done
 * equally often are ordered by the latest one.
 */
export function exercisesDone(workouts: Workout[], { muscle, since }: { muscle?: MuscleGroup; since?: Date } = {}): DoneExercise[] {
  const found = new Map<string, DoneExercise>();
  for (const w of finished(workouts)) {
    if (since && new Date(w.startedAt) < since) continue;
    // A Set, because the same exercise can be in a workout twice.
    const ids = new Set(w.exercises.filter((e) => doneSets(e.sets).length > 0).map((e) => e.exerciseId));
    for (const exerciseId of ids) {
      if (muscle && exerciseById(exerciseId).muscleGroup !== muscle) continue;
      const before = found.get(exerciseId);
      found.set(exerciseId, {
        exerciseId,
        workouts: (before?.workouts ?? 0) + 1,
        lastAt: before && before.lastAt > w.startedAt ? before.lastAt : w.startedAt,
      });
    }
  }
  return [...found.values()].sort((a, b) => b.workouts - a.workouts || b.lastAt.localeCompare(a.lastAt));
}

/**
 * The exercise done most for each muscle, in at least two workouts, so there is
 * something to compare. One per muscle, because a routine's exercises are all done
 * equally often and one leg day would fill the list.
 */
export function mainLifts(workouts: Workout[], since: Date): DoneExercise[] {
  const seen = new Set<MuscleGroup>();
  return exercisesDone(workouts, { since }).filter((e) => {
    const muscle = exerciseById(e.exerciseId).muscleGroup;
    if (e.workouts < 2 || seen.has(muscle)) return false;
    seen.add(muscle);
    return true;
  });
}

/** The moment `days` days before `now`. */
export function daysBefore(days: number, now = new Date()): Date {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return d;
}

/**
 * PRs of one exercise in one workout, together. A heavier set usually breaks three
 * records at once, and three rows with the same name hid the other exercises.
 */
export function groupPRs(prs: PersonalRecord[]): PersonalRecord[][] {
  const groups = new Map<string, PersonalRecord[]>();
  for (const pr of prs) {
    const key = `${pr.workoutId} ${pr.exerciseId}`;
    groups.set(key, [...(groups.get(key) ?? []), pr]);
  }
  return [...groups.values()];
}

/** Ticked sets per muscle group, for workouts since `since`. */
export function setsPerMuscle(workouts: Workout[], since: Date): Record<MuscleGroup, number> {
  const counts: Record<MuscleGroup, number> = { chest: 0, back: 0, legs: 0, shoulders: 0, arms: 0, core: 0, cardio: 0 };
  for (const w of finished(workouts)) {
    if (new Date(w.startedAt) < since) continue;
    for (const e of w.exercises) counts[exerciseById(e.exerciseId).muscleGroup] += doneSets(e.sets).length;
  }
  return counts;
}

export interface Suggestion {
  weightKg: number;
  reps: number;
  reason: string;
}

const roundTo2_5 = (kg: number) => Math.round(kg / 2.5) * 2.5;

/**
 * Next-weight suggestion for an 8 to 12 rep range (build plan section 10).
 * Needs at least two workouts with the exercise.
 */
export function suggestNext(workouts: Workout[], exerciseId: string): Suggestion | null {
  if (exerciseKind(exerciseId) !== "weight_reps") return null;
  const history = exerciseHistory(workouts, exerciseId);
  if (history.length < 2) return null;

  const working = (sets: WorkoutSet[]) => sets.filter((s) => s.type !== "warmup" && s.weightKg && s.reps);
  const last = working(history[0]!.sets);
  const before = working(history[1]!.sets);
  if (last.length === 0) return null;

  const top = Math.max(...last.map((s) => s.weightKg!));
  const atTop = last.filter((s) => s.weightKg === top);
  const lowestReps = Math.min(...atTop.map((s) => s.reps!));
  const legs = exerciseById(exerciseId).muscleGroup === "legs";

  if (atTop.every((s) => s.reps! >= 12)) {
    const step = legs ? 5 : 2.5;
    return { weightKg: top + step, reps: 8, reason: `Every set reached 12 reps. Add ${step} kg.` };
  }
  const beforeLow = before.length > 0 && Math.min(...before.map((s) => s.reps!)) < 8;
  if (lowestReps < 8 && beforeLow) {
    return { weightKg: roundTo2_5(top * 0.9), reps: 8, reason: "Below 8 reps twice in a row. Go about 10% lighter." };
  }
  if (lowestReps < 8) {
    return { weightKg: top, reps: 8, reason: "Stay at this weight and aim for 8 reps." };
  }
  return { weightKg: top, reps: Math.min(12, lowestReps + 1), reason: "Same weight, one more rep." };
}

export type Metric = "max" | "volume" | "best";

/** How far back the numbers on an exercise go. */
export const TREND_DAYS = 60;

export interface Trend {
  /** One value per workout, oldest first: kg, reps or seconds. */
  points: number[];
  /** The headline number: the highest, or for volume the total. */
  value: number;
  /** Latest workout compared with the first. Null with only one. */
  change: number | null;
  /** For "best": the set itself. */
  set: WorkoutSet | null;
}

/**
 * One exercise over the last two months.
 *
 * Without weights, "max" is the most reps or the longest hold and "volume" is
 * all reps or seconds together. "best" is the set with the most weight × reps.
 *
 * @returns null if it wasn't done in that time
 */
export function exerciseTrend(workouts: Workout[], exerciseId: string, metric: Metric, now = Date.now()): Trend | null {
  const kind = exerciseKind(exerciseId);
  const amount = (s: WorkoutSet) => (kind === "reps" ? (s.reps ?? 0) : kind === "duration" ? (s.seconds ?? 0) : setVolume(s));
  const max = (s: WorkoutSet) => (kind === "weight_reps" ? (estimatedMax(s.weightKg, s.reps) ?? s.weightKg ?? 0) : amount(s));
  const days = exerciseHistory(workouts, exerciseId)
    .filter((h) => new Date(h.workout.startedAt).getTime() >= now - TREND_DAYS * DAY_MS)
    .map((h) => workingSets(h.sets))
    .filter((sets) => sets.length > 0)
    .reverse();
  if (days.length === 0) return null;
  const points = days.map((sets) => (metric === "volume" ? sets.reduce((n, s) => n + amount(s), 0) : Math.max(...sets.map(metric === "max" ? max : amount))));
  const value = metric === "volume" ? points.reduce((a, b) => a + b, 0) : Math.max(...points);
  const set = metric === "best" ? (days.flat().find((s) => amount(s) === value) ?? null) : null;
  return { points, value, change: points.length > 1 ? points.at(-1)! - points[0]! : null, set };
}

/** Exercises to add next: same muscles as this workout, easy on injuries, ones done before first. */
export function suggestExercises(workout: Workout, workouts: Workout[], avoid: (exerciseId: string) => boolean, count = 3): Exercise[] {
  const used = new Set(workout.exercises.map((e) => e.exerciseId));
  const muscles = new Set(workout.exercises.map((e) => exerciseById(e.exerciseId).muscleGroup));
  const times = (id: string) => exerciseHistory(workouts, id).length;
  return allExercises()
    .filter((e) => !used.has(e.id) && !avoid(e.id) && (muscles.size === 0 || muscles.has(e.muscleGroup)))
    .map((e) => ({ e, n: times(e.id) }))
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
    .map(({ e }) => e);
}
