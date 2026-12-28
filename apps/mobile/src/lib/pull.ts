/**
 * Brings in what the person's other devices changed, while the app is in use.
 * `download.ts` does the first, full download when someone signs in.
 *
 * It first asks only for ids and times, which is small, and then downloads just
 * the things whose time is new. Three rules keep data safe:
 *
 * 1. Anything still waiting in `syncQueue` belongs to this device. It's skipped.
 * 2. Something here that isn't in Supabase and isn't waiting was sent before, so
 *    another device deleted it. It goes here too.
 * 3. If the account has no profile, nothing changes here. That's an account that
 *    was deleted or never set up, not one where every workout was removed.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { useStore, type StoreData } from "../store";
import { dayFromRow, noTableYet } from "./dayLog";
import { downloadProfile, LOG_COLUMNS, PAGE, ROUTINE_COLUMNS, routineFromRow, WORKOUT_COLUMNS, workoutFromRow, type LogRow, type RoutineRow, type WorkoutRow } from "./download";
import { joinExercises, type CustomExercise } from "./exercises";
import { freshen } from "./tabs";
import type { DayLog, Profile, Routine, Workout } from "./types";

type Kind = "workout" | "routine" | "day";
/** Every id in Supabase with its `updated_at`. */
type Times = Map<string, string>;

/** One kind of thing: what's in Supabase, and the ones that were downloaded. */
interface Changed<T> {
  times: Times;
  items: T[];
}

export interface Changes {
  profile: { profile: Profile; customExercises: CustomExercise[]; updatedAt: string };
  workout: Changed<Workout>;
  routine: Changed<Routine>;
  /** Null if this Supabase project has no table for them yet. */
  day: Changed<DayLog> | null;
}

/** Ids go in the address of the request, which can't be too long. */
const AT_ONCE = 50;

const isWaiting = (s: StoreData, kind: Kind, id: string) => s.syncQueue.some((op) => op.kind === kind && op.id === id);

/**
 * Lists every id and time. Each page starts after the last id instead of at a row
 * number: if another device deletes something between two pages, no row is skipped.
 * A skipped row would look deleted.
 */
async function listTimes(db: SupabaseClient, table: string, key: "id" | "day"): Promise<Times | null> {
  const times: Times = new Map();
  let last: string | null = null;
  for (;;) {
    const all = db.from(table).select(`${key}, updated_at`);
    const { data, error } = await (last === null ? all : all.gt(key, last)).order(key).limit(PAGE);
    if (noTableYet(error)) return null;
    if (error) throw new Error(error.message);
    const rows = data as unknown as ({ updated_at: string } & Record<"id" | "day", string>)[];
    for (const row of rows) times.set(row[key], row.updated_at);
    if (rows.length < PAGE) return times;
    last = rows.at(-1)![key];
  }
}

/** Downloads the things that are new or have a new time. */
async function getChanged<Row, T>(db: SupabaseClient, table: string, key: "id" | "day", columns: string, wanted: string[], read: (row: Row) => T): Promise<T[]> {
  const items: T[] = [];
  for (let i = 0; i < wanted.length; i += AT_ONCE) {
    const { data, error } = await db.from(table).select(columns).in(key, wanted.slice(i, i + AT_ONCE));
    if (error) throw new Error(error.message);
    items.push(...(data as Row[]).map(read));
  }
  return items;
}

/**
 * Downloads what changed and puts it in the store.
 *
 * @throws if anything couldn't be downloaded. Nothing changes here then.
 */
export async function pull(db: SupabaseClient): Promise<void> {
  const profile = await downloadProfile(db);
  if (!profile) return;
  const [workouts, routines, days] = await Promise.all([listTimes(db, "workouts", "id"), listTimes(db, "routines", "id"), listTimes(db, "day_logs", "day")]);
  if (!workouts || !routines) throw new Error("This Supabase project isn't set up.");

  const s = useStore.getState();
  const wanted = (kind: Kind, times: Times, here: { id: string }[]) => {
    const ids = new Set(here.map((x) => x.id));
    return [...times].filter(([id, time]) => !isWaiting(s, kind, id) && (!ids.has(id) || s.cloudSeen[`${kind}:${id}`] !== time)).map(([id]) => id);
  };
  const [newWorkouts, newRoutines, newDays] = await Promise.all([
    getChanged<WorkoutRow, Workout>(db, "workouts", "id", WORKOUT_COLUMNS, wanted("workout", workouts, s.workouts), workoutFromRow),
    getChanged<RoutineRow, Routine>(db, "routines", "id", ROUTINE_COLUMNS, wanted("routine", routines, s.routines), routineFromRow),
    getChanged<LogRow, DayLog>(db, "day_logs", "day", LOG_COLUMNS, days ? wanted("day", days, s.days) : [], dayFromRow),
  ]);

  await freshen(); // Another tab may have too.
  // Merged with what the store holds now, because the person may have changed something meanwhile.
  useStore.setState((now) =>
    applyChanges(now, {
      profile,
      workout: { times: workouts, items: newWorkouts },
      routine: { times: routines, items: newRoutines },
      day: days && { times: days, items: newDays },
    }),
  );
}

/**
 * Works out the store after the changes.
 *
 * @returns only the parts that changed. Unchanged things stay the same object, so
 *   screens don't redraw and nothing is written to the database again.
 */
export function applyChanges(s: StoreData, cloud: Changes): Partial<StoreData> {
  const next: Partial<StoreData> = {};
  const seen: Record<string, string> = {};

  /** Joins one list, or returns null if nothing in it changed. New things go at the end. */
  const join = <T extends { id: string }>(kind: Kind, here: T[], { times, items }: Changed<T>): T[] | null => {
    const downloaded = new Map(items.filter((x) => !isWaiting(s, kind, x.id)).map((x) => [x.id, x]));
    const ids = new Set(here.map((x) => x.id));
    for (const [id, time] of times) {
      const key = `${kind}:${id}`;
      const before = s.cloudSeen[key];
      if (downloaded.has(id)) seen[key] = time;
      // Not downloaded, so keep the time of the copy we have. A newer one is fetched next time.
      else if (before !== undefined) seen[key] = before;
    }
    const kept = here.filter((x) => times.has(x.id) || isWaiting(s, kind, x.id));
    if (downloaded.size === 0 && kept.length === here.length) return null;
    return [...kept.map((x) => downloaded.get(x.id) ?? x), ...[...downloaded.values()].filter((x) => !ids.has(x.id))];
  };

  const workouts = join("workout", s.workouts, cloud.workout);
  if (workouts) {
    next.workouts = workouts.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    // A post can't stay without its workout, and sending one would be refused forever.
    const left = new Set(workouts.map((w) => w.id));
    const gone = new Set(s.workouts.filter((w) => !left.has(w.id)).map((w) => w.id));
    if (s.posts.some((p) => gone.has(p.workoutId))) next.posts = s.posts.filter((p) => !gone.has(p.workoutId));
    if (s.syncQueue.some((op) => op.kind === "post" && gone.has(op.id))) next.syncQueue = s.syncQueue.filter((op) => !(op.kind === "post" && gone.has(op.id)));
  }

  const routines = join("routine", s.routines, cloud.routine);
  if (routines) next.routines = routines;

  if (cloud.day) {
    const days = join("day", s.days, cloud.day);
    if (days) next.days = days.sort((a, b) => b.id.localeCompare(a.id));
  } else {
    for (const [key, time] of Object.entries(s.cloudSeen)) if (key.startsWith("day:")) seen[key] = time;
  }

  if (s.syncQueue.some((op) => op.kind === "profile")) {
    if (s.cloudSeen.profile !== undefined) seen.profile = s.cloudSeen.profile;
  } else {
    seen.profile = cloud.profile.updatedAt;
    if (s.cloudSeen.profile !== seen.profile) {
      next.profile = cloud.profile.profile;
      // Exercises are only ever hidden, never deleted. One that's here and not in the
      // account was erased by an older version of the app, so it's sent again.
      const inAccount = cloud.profile.customExercises;
      next.customExercises = joinExercises(inAccount, s.customExercises);
      if (next.customExercises.length > inAccount.length) next.syncQueue = [...(next.syncQueue ?? s.syncQueue), { kind: "profile" }];
    }
  }

  const keys = Object.keys(seen);
  if (keys.length !== Object.keys(s.cloudSeen).length || keys.some((k) => seen[k] !== s.cloudSeen[k])) next.cloudSeen = seen;
  return next;
}
