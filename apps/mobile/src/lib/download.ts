/**
 * Brings a person's data from Supabase to this phone when they sign in, and
 * joins it with what was already here.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { goalFrom } from "../db/repo";
import type { StoreData } from "../store";
import { DAY_COLUMNS, dayFromRow, joinDays, noTableYet, type DayRow } from "./dayLog";
import { parseCustomExercises, type CustomExercise } from "./exercises";
import { newId } from "./id";
import { sampleRoutines } from "./sampleRoutines";
import type { DayLog, PlannedSet, Profile, Routine, SetType, SyncOp, Unit, Workout } from "./types";

export interface CloudData {
  /** Null if this account never finished the welcome screen. */
  profile: Profile | null;
  routines: Routine[];
  /** Newest first, like in the store. */
  workouts: Workout[];
  /** Missing if the account has none. */
  customExercises?: CustomExercise[];
  /** Body and food. Missing if the account has none. */
  days?: DayLog[];
  /** When each thing last changed in Supabase (see `cloudSeen` in store.ts). */
  seen?: Record<string, string>;
}

/** Supabase sends at most 1,000 rows at a time, so we ask page by page. */
export const PAGE = 500;

interface ExerciseRow {
  id: string;
  position: number;
  exercise_id: string;
  rest_seconds: number;
  notes: string;
}
export interface WorkoutRow {
  id: string;
  updated_at: string;
  routine_id: string | null;
  name: string;
  notes: string;
  started_at: string;
  ended_at: string;
  goal_sets: number | null;
  workout_exercises: (ExerciseRow & {
    workout_sets: {
      id: string;
      position: number;
      set_type: SetType;
      weight_kg: number | null;
      reps: number | null;
      seconds: number | null;
      done: boolean;
      goal_weight_kg: number | null;
      goal_reps: number | null;
      goal_seconds: number | null;
    }[];
  })[];
}
export type LogRow = DayRow & { updated_at: string };
export interface RoutineRow {
  id: string;
  updated_at: string;
  name: string;
  notes: string;
  created_at: string;
  routine_exercises: (ExerciseRow & {
    sets: { type: SetType; weight_kg: number | null; reps: number | null; seconds: number | null }[];
  })[];
}

const inOrder = <T extends { position: number }>(rows: T[]) => [...rows].sort((a, b) => a.position - b.position);
/** Supabase writes times as "+00:00". The app writes and sorts them as "Z". */
const isoTime = (time: string) => new Date(time).toISOString();

type Page = PromiseLike<{ data: unknown; error: { message: string } | null }>;

/** Gets every row. One failed page fails the whole download, so nobody ends up with half their workouts. */
async function everyRow<T>(page: (from: number, to: number) => Page): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error(error.message);
    const got = data as T[];
    rows.push(...got);
    if (got.length < PAGE) return rows;
  }
}

export const WORKOUT_COLUMNS =
  "id, updated_at, routine_id, name, notes, started_at, ended_at, goal_sets, workout_exercises(id, position, exercise_id, rest_seconds, notes, workout_sets(id, position, set_type, weight_kg, reps, seconds, done, goal_weight_kg, goal_reps, goal_seconds))";
export const ROUTINE_COLUMNS = "id, updated_at, name, notes, created_at, routine_exercises(id, position, exercise_id, rest_seconds, notes, sets)";
export const LOG_COLUMNS = `day, updated_at, ${DAY_COLUMNS.join(", ")}`;

export const workoutFromRow = (w: WorkoutRow): Workout => ({
  id: w.id,
  routineId: w.routine_id,
  name: w.name,
  notes: w.notes,
  startedAt: isoTime(w.started_at),
  endedAt: isoTime(w.ended_at),
  ...(w.goal_sets == null ? {} : { goalSets: w.goal_sets }),
  exercises: inOrder(w.workout_exercises).map((e) => ({
    id: e.id,
    exerciseId: e.exercise_id,
    restSeconds: e.rest_seconds,
    notes: e.notes,
    sets: inOrder(e.workout_sets).map((s) => ({
      id: s.id,
      type: s.set_type,
      weightKg: s.weight_kg,
      reps: s.reps,
      seconds: s.seconds,
      done: s.done,
      ...goalFrom(s),
    })),
  })),
});

export const routineFromRow = (r: RoutineRow): Routine => ({
  id: r.id,
  name: r.name,
  notes: r.notes,
  createdAt: isoTime(r.created_at),
  exercises: inOrder(r.routine_exercises).map((e) => ({
    id: e.id,
    exerciseId: e.exercise_id,
    restSeconds: e.rest_seconds,
    notes: e.notes,
    sets: e.sets.map((s): PlannedSet => ({ type: s.type, weightKg: s.weight_kg, reps: s.reps, seconds: s.seconds })),
  })),
});

/** The profile row and what sits on it. @throws if it couldn't be read */
export async function downloadProfile(db: SupabaseClient): Promise<{ profile: Profile; customExercises: CustomExercise[]; updatedAt: string } | null> {
  const { data, error } = await db.from("profiles").select("display_name, weekly_goal, unit, default_rest_seconds, custom_exercises, updated_at").maybeSingle();
  if (error) throw new Error(error.message);
  const p = data as { display_name: string; weekly_goal: number; unit: Unit; default_rest_seconds: number; custom_exercises?: unknown; updated_at: string } | null;
  return (
    p && {
      profile: { name: p.display_name, weeklyGoal: p.weekly_goal, unit: p.unit, defaultRestSeconds: p.default_rest_seconds },
      customExercises: parseCustomExercises(p.custom_exercises),
      updatedAt: p.updated_at,
    }
  );
}

/**
 * Gets everything the signed-in person has saved. The database only ever returns
 * their own rows.
 *
 * @throws if anything couldn't be downloaded
 */
export async function download(db: SupabaseClient): Promise<CloudData> {
  const [profile, workouts, routines, days] = await Promise.all([
    downloadProfile(db),
    // Sorted by id too, or two workouts with the same time could swap between pages.
    everyRow<WorkoutRow>((from, to) =>
      db.from("workouts").select(WORKOUT_COLUMNS).order("started_at", { ascending: false }).order("id").range(from, to),
    ),
    everyRow<RoutineRow>((from, to) => db.from("routines").select(ROUTINE_COLUMNS).order("created_at").order("id").range(from, to)),
    everyRow<LogRow>(async (from, to) => {
      const page = await db.from("day_logs").select(LOG_COLUMNS).order("day", { ascending: false }).range(from, to);
      return noTableYet(page.error) ? { data: [], error: null } : page;
    }),
  ]);

  return {
    profile: profile && profile.profile,
    customExercises: profile?.customExercises ?? [],
    days: days.map(dayFromRow),
    workouts: workouts.map(workoutFromRow),
    routines: routines.map(routineFromRow),
    // Remembered, so the next sync doesn't download all of this again.
    seen: {
      ...(profile ? { profile: profile.updatedAt } : {}),
      ...Object.fromEntries(workouts.map((w) => [`workout:${w.id}`, w.updated_at])),
      ...Object.fromEntries(routines.map((r) => [`routine:${r.id}`, r.updated_at])),
      ...Object.fromEntries(days.map((d) => [`day:${d.day}`, d.updated_at])),
    },
  };
}

/** What a routine says, without its ids. Two routines with the same content are the same to a person. */
const content = (r: Routine) =>
  JSON.stringify([
    r.name,
    r.notes,
    r.exercises.map((e) => [e.exerciseId, e.restSeconds, e.notes, e.sets.map((s) => [s.type, s.weightKg, s.reps, s.seconds])]),
  ]);

/**
 * Joins an account's data with what is on this phone.
 *
 * Anything added from the phone gets new ids. The old ones may already be in
 * Supabase under the guest, and nobody can change another person's rows, so
 * sending them again would be refused.
 *
 * @param phone what the store holds now
 * @param addPhone true to add this phone's workouts and routines to the account.
 *   False drops them, except a workout that is still going.
 * @returns everything the store should hold next. New things are queued for Supabase.
 */
export function joinData(cloud: CloudData, phone: StoreData, addPhone: boolean, accountEmail: string): StoreData {
  const inAccount = new Map(cloud.routines.map((r) => [content(r), r.id]));
  // Every new phone has these. Adding them would give everyone a second Push 1,
  // or bring back ones they deleted. An account that was never used still gets them.
  const samples = new Set(sampleRoutines().map(content));

  /** Where each of the phone's routines ended up, so its workouts still point to the right one. */
  const routineIds = new Map<string, string>();
  const addedRoutines: Routine[] = [];
  for (const r of phone.routines) {
    const same = inAccount.get(content(r));
    if (same) {
      routineIds.set(r.id, same);
    } else if (addPhone && (!samples.has(content(r)) || !cloud.profile)) {
      const added = { ...r, id: newId(), exercises: r.exercises.map((e) => ({ ...e, id: newId() })) };
      routineIds.set(r.id, added.id);
      addedRoutines.push(added);
    }
  }
  const newRoutineId = (id: string | null) => (id && routineIds.get(id)) ?? null;

  const addedWorkouts = (addPhone ? phone.workouts : []).map((w) => ({
    ...w,
    id: newId(),
    routineId: newRoutineId(w.routineId),
    exercises: w.exercises.map((e) => ({ ...e, id: newId(), sets: e.sets.map((s) => ({ ...s, id: newId() })) })),
  }));

  /** The phone's workouts got new ids above, so its posts and plan point to those. */
  const workoutIds = new Map(addPhone ? phone.workouts.map((w, i) => [w.id, addedWorkouts[i]!.id]) : []);
  if (phone.active) workoutIds.set(phone.active.id, phone.active.id);

  const syncQueue: SyncOp[] = [
    ...addedRoutines.map((r) => ({ kind: "routine" as const, id: r.id })),
    ...addedWorkouts.map((w) => ({ kind: "workout" as const, id: w.id })),
  ];

  // The person's own exercises keep their ids, because workouts point to them. The
  // workout still going needs its ones even when the rest of the phone is dropped.
  const inCloud = cloud.customExercises ?? [];
  const going = new Set(phone.active?.exercises.map((e) => e.exerciseId));
  const addedExercises = phone.customExercises.filter((e) => (addPhone || going.has(e.id)) && !inCloud.some((c) => c.id === e.id));

  const body = joinDays(cloud.days ?? [], addPhone ? phone.days : []);
  syncQueue.push(...body.changed.map((id) => ({ kind: "day" as const, id })));

  if ((!cloud.profile && phone.profile.name) || addedExercises.length > 0) syncQueue.push({ kind: "profile" });

  return {
    profile: cloud.profile ?? phone.profile,
    routines: [...cloud.routines, ...addedRoutines],
    workouts: [...cloud.workouts, ...addedWorkouts].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    // Never uploaded, so it can keep its id.
    active: phone.active && { ...phone.active, routineId: newRoutineId(phone.active.routineId) },
    rest: phone.rest,
    routineDraft: null,
    syncQueue,
    theme: phone.theme,
    looks: phone.looks,
    lettering: phone.lettering,
    language: phone.language,
    handsFree: phone.handsFree,
    speakReplies: phone.speakReplies,
    voice: phone.voice,
    doubleCheck: phone.doubleCheck,
    reminders: phone.reminders,
    recap: phone.recap,
    greeter: phone.greeter,
    accountEmail,
    cloudSeen: cloud.seen ?? {},
    days: body.days,
    proteinGoal: phone.proteinGoal,
    // Never uploaded, so the phone's list is the only one.
    injuries: phone.injuries,
    posts: phone.posts.flatMap((p) => {
      const workoutId = workoutIds.get(p.workoutId);
      return workoutId ? { ...p, workoutId } : [];
    }),
    plan: phone.plan && { ...phone.plan, days: phone.plan.days.map((d) => ({ ...d, workoutId: (d.workoutId && workoutIds.get(d.workoutId)) || null })) },
    planDraft: phone.planDraft,
    customExercises: [...addedExercises, ...inCloud],
  };
}
