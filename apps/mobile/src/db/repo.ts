/**
 * The installed app's database (SQLite). The website uses idb.ts. The tables match the Supabase ones in
 * supabase/migrations, so syncing is a straight copy.
 *
 * These functions take a small `Db` interface instead of expo-sqlite directly,
 * so tests can run them against Node's built-in SQLite.
 */
import { DAY_COLUMNS, dayColumns, dayFromRow, type DayRow } from "../lib/dayLog";
import { hasGoal } from "../lib/goals";
import type { DayLog, PlannedSet, Post, Profile, Routine, SetGoal, SetType, SyncOp, Workout } from "../lib/types";

type Value = string | number | null;

export interface Db {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: Value[]): Promise<unknown>;
  getAllAsync<T>(source: string, params: Value[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

const VERSION = 6;

/** Creates or upgrades the tables. Each schema change gets its own step and version. */
export async function migrate(db: Db): Promise<void> {
  await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  const [row] = await db.getAllAsync<{ user_version: number }>("PRAGMA user_version", []);
  const version = row?.user_version ?? 0;
  if (version > VERSION) throw new Error("This database is from a newer version of Inko.");
  if (version === VERSION) return;

  await db.withTransactionAsync(async () => {
    if (version < 1) {
      await db.execAsync(`
        CREATE TABLE profile (
          id                   INTEGER PRIMARY KEY CHECK (id = 1),
          display_name         TEXT NOT NULL,
          weekly_goal          INTEGER NOT NULL,
          unit                 TEXT NOT NULL,
          default_rest_seconds INTEGER NOT NULL
        );
        CREATE TABLE routines (
          id         TEXT PRIMARY KEY,
          name       TEXT NOT NULL,
          notes      TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          position   INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE routine_exercises (
          id           TEXT PRIMARY KEY,
          routine_id   TEXT NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
          position     INTEGER NOT NULL,
          exercise_id  TEXT NOT NULL,
          rest_seconds INTEGER NOT NULL,
          notes        TEXT NOT NULL DEFAULT '',
          sets         TEXT NOT NULL DEFAULT '[]'  -- planned sets as JSON
        );
        -- ended_at is NULL for the workout in progress.
        CREATE TABLE workouts (
          id         TEXT PRIMARY KEY,
          routine_id TEXT,
          name       TEXT NOT NULL,
          notes      TEXT NOT NULL DEFAULT '',
          started_at TEXT NOT NULL,
          ended_at   TEXT
        );
        CREATE INDEX workouts_started ON workouts (started_at DESC);
        CREATE TABLE workout_exercises (
          id           TEXT PRIMARY KEY,
          workout_id   TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
          position     INTEGER NOT NULL,
          exercise_id  TEXT NOT NULL,
          rest_seconds INTEGER NOT NULL,
          notes        TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX workout_exercises_workout ON workout_exercises (workout_id, position);
        CREATE TABLE workout_sets (
          id                  TEXT PRIMARY KEY,
          workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
          position            INTEGER NOT NULL,
          set_type            TEXT NOT NULL,
          weight_kg           REAL,
          reps                INTEGER,
          seconds             INTEGER,
          done                INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX workout_sets_exercise ON workout_sets (workout_exercise_id, position);
        -- Things still to copy to Supabase. ref is '' for the profile.
        CREATE TABLE sync_queue (
          kind      TEXT NOT NULL,
          ref       TEXT NOT NULL DEFAULT '',
          position  INTEGER NOT NULL,
          PRIMARY KEY (kind, ref)
        );
        -- Small bits of app state: the rest timer, the routine being edited, first-run flags.
        CREATE TABLE app_state (
          key   TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
    }
    // Goals: what was planned for each set, and how many sets had a goal.
    if (version < 2) {
      await db.execAsync(`
        ALTER TABLE workouts ADD COLUMN goal_sets INTEGER;
        ALTER TABLE workout_sets ADD COLUMN goal_weight_kg REAL;
        ALTER TABLE workout_sets ADD COLUMN goal_reps INTEGER;
        ALTER TABLE workout_sets ADD COLUMN goal_seconds INTEGER;
      `);
    }
    // Posts in the feed. photos is JSON: file names on a phone, whole pictures in a browser.
    if (version < 3) {
      await db.execAsync(`
        CREATE TABLE posts (
          id         TEXT PRIMARY KEY,
          workout_id TEXT NOT NULL,
          caption    TEXT NOT NULL DEFAULT '',
          photos     TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL
        );
      `);
    }
    // Body and food, one row a day.
    if (version < 4) {
      await db.execAsync(`
        CREATE TABLE day_logs (
          day            TEXT PRIMARY KEY,
          weight_kg      REAL,
          waist_cm       REAL,
          fat_percent    REAL,
          muscle_percent REAL,
          protein_g      INTEGER,
          water_ml       INTEGER
        );
      `);
    }
    if (version < 5) await db.execAsync("ALTER TABLE day_logs ADD COLUMN energy_kcal INTEGER;");
    // Who a post is for, as JSON. NULL is everyone in the person's spaces.
    if (version < 6) await db.execAsync("ALTER TABLE posts ADD COLUMN audience TEXT;");
    await db.execAsync(`PRAGMA user_version = ${VERSION}`);
  });
}

export interface Loaded {
  profile: Profile | null;
  routines: Routine[];
  workouts: Workout[];
  active: Workout | null;
  posts: Post[];
  days: DayLog[];
  syncQueue: SyncOp[];
  state: Record<string, string>;
}

interface WorkoutRow {
  id: string;
  routine_id: string | null;
  name: string;
  notes: string;
  started_at: string;
  ended_at: string | null;
  goal_sets: number | null;
}
interface ExerciseRow {
  id: string;
  parent_id: string;
  exercise_id: string;
  rest_seconds: number;
  notes: string;
}
interface SetRow {
  id: string;
  workout_exercise_id: string;
  set_type: SetType;
  weight_kg: number | null;
  reps: number | null;
  seconds: number | null;
  done: number;
  goal_weight_kg: number | null;
  goal_reps: number | null;
  goal_seconds: number | null;
}

/** A set's goal from its three columns, for the phone's database and Supabase. Nothing if there is none. */
export function goalFrom(row: { goal_weight_kg: number | null; goal_reps: number | null; goal_seconds: number | null }): { goal?: SetGoal } {
  const goal = { weightKg: row.goal_weight_kg, reps: row.goal_reps, seconds: row.goal_seconds };
  return hasGoal(goal) ? { goal } : {};
}

function groupBy<T, K>(rows: T[], key: (r: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const r of rows) {
    const k = key(r);
    const list = map.get(k);
    if (list) list.push(r);
    else map.set(k, [r]);
  }
  return map;
}

/** Reads everything into memory. Fine for one person's training log. */
export async function loadAll(db: Db): Promise<Loaded> {
  const [profileRow] = await db.getAllAsync<{ display_name: string; weekly_goal: number; unit: "kg" | "lb"; default_rest_seconds: number }>(
    "SELECT display_name, weekly_goal, unit, default_rest_seconds FROM profile WHERE id = 1",
    [],
  );

  const routineRows = await db.getAllAsync<{ id: string; name: string; notes: string; created_at: string }>(
    "SELECT id, name, notes, created_at FROM routines ORDER BY position, created_at",
    [],
  );
  const routineExercises = groupBy(
    await db.getAllAsync<ExerciseRow & { sets: string }>(
      "SELECT id, routine_id AS parent_id, exercise_id, rest_seconds, notes, sets FROM routine_exercises ORDER BY position",
      [],
    ),
    (r) => r.parent_id,
  );
  const routines: Routine[] = routineRows.map((r) => ({
    id: r.id,
    name: r.name,
    notes: r.notes,
    createdAt: r.created_at,
    exercises: (routineExercises.get(r.id) ?? []).map((e) => ({
      id: e.id,
      exerciseId: e.exercise_id,
      restSeconds: e.rest_seconds,
      notes: e.notes,
      sets: JSON.parse(e.sets) as PlannedSet[],
    })),
  }));

  const workoutRows = await db.getAllAsync<WorkoutRow>(
    "SELECT id, routine_id, name, notes, started_at, ended_at, goal_sets FROM workouts ORDER BY started_at DESC",
    [],
  );
  const workoutExercises = groupBy(
    await db.getAllAsync<ExerciseRow>(
      "SELECT id, workout_id AS parent_id, exercise_id, rest_seconds, notes FROM workout_exercises ORDER BY position",
      [],
    ),
    (r) => r.parent_id,
  );
  const sets = groupBy(
    await db.getAllAsync<SetRow>(
      "SELECT id, workout_exercise_id, set_type, weight_kg, reps, seconds, done, goal_weight_kg, goal_reps, goal_seconds FROM workout_sets ORDER BY position",
      [],
    ),
    (r) => r.workout_exercise_id,
  );
  const all: Workout[] = workoutRows.map((w) => ({
    id: w.id,
    routineId: w.routine_id,
    name: w.name,
    notes: w.notes,
    startedAt: w.started_at,
    endedAt: w.ended_at,
    ...(w.goal_sets === null ? {} : { goalSets: w.goal_sets }),
    exercises: (workoutExercises.get(w.id) ?? []).map((e) => ({
      id: e.id,
      exerciseId: e.exercise_id,
      restSeconds: e.rest_seconds,
      notes: e.notes,
      sets: (sets.get(e.id) ?? []).map((s) => ({
        id: s.id,
        type: s.set_type,
        weightKg: s.weight_kg,
        reps: s.reps,
        seconds: s.seconds,
        done: s.done === 1,
        ...goalFrom(s),
      })),
    })),
  }));

  const posts = await db.getAllAsync<{ id: string; workout_id: string; caption: string; photos: string; created_at: string; audience: string | null }>(
    "SELECT id, workout_id, caption, photos, created_at, audience FROM posts ORDER BY created_at DESC",
    [],
  );
  const days = await db.getAllAsync<DayRow>(`SELECT day, ${DAY_COLUMNS.join(", ")} FROM day_logs ORDER BY day DESC`, []);
  const queue = await db.getAllAsync<{ kind: SyncOp["kind"]; ref: string }>("SELECT kind, ref FROM sync_queue ORDER BY position", []);
  const state = await db.getAllAsync<{ key: string; value: string }>("SELECT key, value FROM app_state", []);

  return {
    profile: profileRow
      ? {
          name: profileRow.display_name,
          weeklyGoal: profileRow.weekly_goal,
          unit: profileRow.unit,
          defaultRestSeconds: profileRow.default_rest_seconds,
        }
      : null,
    routines,
    workouts: all.filter((w) => w.endedAt !== null),
    active: all.find((w) => w.endedAt === null) ?? null,
    posts: posts.map((p) => ({ id: p.id, workoutId: p.workout_id, caption: p.caption, photos: JSON.parse(p.photos) as string[], createdAt: p.created_at, ...(p.audience && { audience: JSON.parse(p.audience) as Post["audience"] }) })),
    days: days.map(dayFromRow),
    syncQueue: queue.map((q) => (q.kind === "profile" ? { kind: "profile" } : { kind: q.kind, id: q.ref })),
    state: Object.fromEntries(state.map((s) => [s.key, s.value])),
  };
}

async function removeWorkoutRows(db: Db, id: string) {
  await db.runAsync(
    "DELETE FROM workout_sets WHERE workout_exercise_id IN (SELECT id FROM workout_exercises WHERE workout_id = ?)",
    [id],
  );
  await db.runAsync("DELETE FROM workout_exercises WHERE workout_id = ?", [id]);
}

/** Saves a whole workout, replacing what was there. Used for the workout in progress too. */
export async function saveWorkout(db: Db, w: Workout): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO workouts (id, routine_id, name, notes, started_at, ended_at, goal_sets) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET routine_id = excluded.routine_id, name = excluded.name, notes = excluded.notes,
         started_at = excluded.started_at, ended_at = excluded.ended_at, goal_sets = excluded.goal_sets`,
      [w.id, w.routineId, w.name, w.notes, w.startedAt, w.endedAt, w.goalSets ?? null],
    );
    await removeWorkoutRows(db, w.id);
    for (const [i, e] of w.exercises.entries()) {
      await db.runAsync(
        "INSERT INTO workout_exercises (id, workout_id, position, exercise_id, rest_seconds, notes) VALUES (?, ?, ?, ?, ?, ?)",
        [e.id, w.id, i, e.exerciseId, e.restSeconds, e.notes],
      );
      for (const [j, s] of e.sets.entries()) {
        await db.runAsync(
          "INSERT INTO workout_sets (id, workout_exercise_id, position, set_type, weight_kg, reps, seconds, done, goal_weight_kg, goal_reps, goal_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [s.id, e.id, j, s.type, s.weightKg, s.reps, s.seconds, s.done ? 1 : 0, s.goal?.weightKg ?? null, s.goal?.reps ?? null, s.goal?.seconds ?? null],
        );
      }
    }
  });
}

export async function deleteWorkout(db: Db, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    await removeWorkoutRows(db, id);
    await db.runAsync("DELETE FROM workouts WHERE id = ?", [id]);
  });
}

export async function saveRoutine(db: Db, r: Routine, position: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO routines (id, name, notes, created_at, position) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, notes = excluded.notes, position = excluded.position`,
      [r.id, r.name, r.notes, r.createdAt, position],
    );
    await db.runAsync("DELETE FROM routine_exercises WHERE routine_id = ?", [r.id]);
    for (const [i, e] of r.exercises.entries()) {
      await db.runAsync(
        "INSERT INTO routine_exercises (id, routine_id, position, exercise_id, rest_seconds, notes, sets) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [e.id, r.id, i, e.exerciseId, e.restSeconds, e.notes, JSON.stringify(e.sets)],
      );
    }
  });
}

export async function deleteRoutine(db: Db, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM routine_exercises WHERE routine_id = ?", [id]);
    await db.runAsync("DELETE FROM routines WHERE id = ?", [id]);
  });
}

export async function savePost(db: Db, p: Post): Promise<void> {
  await db.runAsync("INSERT OR REPLACE INTO posts (id, workout_id, caption, photos, created_at, audience) VALUES (?, ?, ?, ?, ?, ?)", [
    p.id,
    p.workoutId,
    p.caption,
    JSON.stringify(p.photos),
    p.createdAt,
    p.audience ? JSON.stringify(p.audience) : null,
  ]);
}

export async function deletePost(db: Db, id: string): Promise<void> {
  await db.runAsync("DELETE FROM posts WHERE id = ?", [id]);
}

export async function saveDay(db: Db, d: DayLog): Promise<void> {
  const columns = dayColumns(d);
  await db.runAsync(`INSERT OR REPLACE INTO day_logs (day, ${DAY_COLUMNS.join(", ")}) VALUES (?${", ?".repeat(DAY_COLUMNS.length)})`, [
    d.id,
    ...DAY_COLUMNS.map((c) => columns[c]!),
  ]);
}

export async function deleteDay(db: Db, id: string): Promise<void> {
  await db.runAsync("DELETE FROM day_logs WHERE day = ?", [id]);
}

export async function saveProfile(db: Db, p: Profile): Promise<void> {
  await db.runAsync(
    `INSERT INTO profile (id, display_name, weekly_goal, unit, default_rest_seconds) VALUES (1, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET display_name = excluded.display_name, weekly_goal = excluded.weekly_goal,
       unit = excluded.unit, default_rest_seconds = excluded.default_rest_seconds`,
    [p.name, p.weeklyGoal, p.unit, p.defaultRestSeconds],
  );
}

/** What `replaceAll` saves. The store's data has the same shape. */
export interface Everything {
  profile: Profile;
  routines: Routine[];
  workouts: Workout[];
  active: Workout | null;
  syncQueue: SyncOp[];
  rest: object | null;
  routineDraft: Routine | null;
  theme: string;
  looks: object;
  lettering: object;
  language: string | null;
  handsFree: boolean;
  accountEmail: string | null;
  injuries: readonly string[];
  customExercises: readonly object[];
  posts: Post[];
  cloudSeen: Record<string, string>;
  days: DayLog[];
  proteinGoal: number | null;
  plan: object | null;
  planDraft: object | null;
  reminders: object;
  recap: object;
  greeter: object;
}

/** The bits of app state in `data`, as they're saved. null means it isn't there. */
export function stateOf(data: Everything): Record<string, string | null> {
  const json = (value: object | null) => (value ? JSON.stringify(value) : null);
  return {
    rest: json(data.rest),
    routine_draft: json(data.routineDraft),
    plan: json(data.plan),
    plan_draft: json(data.planDraft),
    cloud_seen: JSON.stringify(data.cloudSeen),
    protein_goal: data.proteinGoal === null ? null : String(data.proteinGoal),
    theme: data.theme,
    looks: JSON.stringify(data.looks),
    lettering: JSON.stringify(data.lettering),
    language: data.language,
    hands_free: data.handsFree ? "1" : null,
    account_email: data.accountEmail,
    injuries: JSON.stringify(data.injuries),
    reminders: JSON.stringify(data.reminders),
    recap: JSON.stringify(data.recap),
    greeter: JSON.stringify(data.greeter),
    custom_exercises: JSON.stringify(data.customExercises),
  };
}

/**
 * Swaps the whole training log for another one, in a single transaction. Either
 * all of it is saved or nothing changes. First-run flags in app_state stay.
 */
export async function replaceAll(db: Db, data: Everything): Promise<void> {
  // The save functions below open their own transaction, and SQLite allows only
  // one at a time. Inside ours, theirs just runs.
  const inside: Db = {
    execAsync: (sql) => db.execAsync(sql),
    runAsync: (sql, params) => db.runAsync(sql, params),
    getAllAsync: (sql, params) => db.getAllAsync(sql, params),
    withTransactionAsync: (task) => task(),
  };
  await db.withTransactionAsync(async () => {
    for (const table of ["workout_sets", "workout_exercises", "workouts", "routine_exercises", "routines", "posts", "day_logs"]) {
      await db.runAsync(`DELETE FROM ${table}`, []);
    }
    for (const w of data.workouts) await saveWorkout(inside, w);
    if (data.active) await saveWorkout(inside, data.active);
    for (const [i, r] of data.routines.entries()) await saveRoutine(inside, r, i);
    for (const p of data.posts) await savePost(inside, p);
    for (const d of data.days) await saveDay(inside, d);
    await saveProfile(inside, data.profile);
    await saveQueue(inside, data.syncQueue);
    for (const [key, value] of Object.entries(stateOf(data))) await saveState(inside, key, value);
  });
}

/** The queue is short, so it's rewritten whole. */
export async function saveQueue(db: Db, ops: SyncOp[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM sync_queue", []);
    for (const [i, op] of ops.entries()) {
      await db.runAsync("INSERT INTO sync_queue (kind, ref, position) VALUES (?, ?, ?)", [op.kind, op.kind === "profile" ? "" : op.id, i]);
    }
  });
}

/** Saves a bit of app state, or removes it when `value` is null. */
export async function saveState(db: Db, key: string, value: string | null): Promise<void> {
  if (value === null) await db.runAsync("DELETE FROM app_state WHERE key = ?", [key]);
  else
    await db.runAsync("INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", [
      key,
      value,
    ]);
}
