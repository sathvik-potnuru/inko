/**
 * Runs the on-device database code against Node's built-in SQLite, which
 * speaks the same SQL as expo-sqlite on the phone.
 */
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import * as repo from "../src/db/repo";
import { emptyDay } from "../src/lib/dayLog";
import type { Routine, Workout } from "../src/lib/types";

function memoryDb(): repo.Db & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  return {
    raw,
    execAsync: async (sql) => {
      raw.exec(sql);
    },
    runAsync: async (sql, params) => raw.prepare(sql).run(...params),
    getAllAsync: async <T,>(sql: string, params: (string | number | null)[]) => raw.prepare(sql).all(...params) as T[],
    withTransactionAsync: async (task) => {
      raw.exec("BEGIN");
      try {
        await task();
        raw.exec("COMMIT");
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    },
  };
}

const workout = (id: string, endedAt: string | null, reps = 8): Workout => ({
  id,
  name: "Push 1",
  routineId: "r1",
  startedAt: "2026-12-26T10:00:00.000Z",
  endedAt,
  notes: "",
  exercises: [
    {
      id: `${id}-e1`,
      exerciseId: "flat_barbell_bench",
      restSeconds: 150,
      notes: "felt strong",
      sets: [
        { id: `${id}-s1`, type: "warmup", weightKg: 40, reps: 10, seconds: null, done: true },
        { id: `${id}-s2`, type: "normal", weightKg: 62.5, reps, seconds: null, done: true },
      ],
    },
  ],
});

const routine: Routine = {
  id: "r1",
  name: "Push 1",
  notes: "",
  createdAt: "2026-12-26T09:00:00.000Z",
  exercises: [
    { id: "re1", exerciseId: "flat_barbell_bench", restSeconds: 150, notes: "", sets: [{ type: "normal", weightKg: null, reps: 8, seconds: null }] },
  ],
};

describe("on-device database", () => {
  it("creates the tables once and can run again safely", async () => {
    const db = memoryDb();
    await repo.migrate(db);
    await repo.migrate(db);
    expect(await repo.loadAll(db)).toMatchObject({ profile: null, routines: [], workouts: [], active: null, syncQueue: [] });
  });

  it("saves and loads workouts, routines, profile, queue and state exactly", async () => {
    const db = memoryDb();
    await repo.migrate(db);
    const finished = workout("w1", "2026-12-26T11:00:00.000Z");
    const going = workout("w2", null);
    await repo.saveWorkout(db, finished);
    await repo.saveWorkout(db, going);
    await repo.saveRoutine(db, routine, 0);
    await repo.saveProfile(db, { name: "Sai", weeklyGoal: 5, unit: "kg", defaultRestSeconds: 120 });
    await repo.saveQueue(db, [{ kind: "workout", id: "w1" }, { kind: "profile" }]);
    await repo.saveState(db, "samples_added", "1");

    const loaded = await repo.loadAll(db);
    expect(loaded.workouts).toEqual([finished]);
    expect(loaded.active).toEqual(going);
    expect(loaded.routines).toEqual([routine]);
    expect(loaded.profile).toEqual({ name: "Sai", weeklyGoal: 5, unit: "kg", defaultRestSeconds: 120 });
    expect(loaded.syncQueue).toEqual([{ kind: "workout", id: "w1" }, { kind: "profile" }]);
    expect(loaded.state).toEqual({ samples_added: "1" });
  });

  it("replaces a workout's sets when it's saved again, and deletes it fully", async () => {
    const db = memoryDb();
    await repo.migrate(db);
    await repo.saveWorkout(db, workout("w1", null, 8));
    await repo.saveWorkout(db, { ...workout("w1", "2026-12-26T11:00:00.000Z", 10), exercises: [workout("w1", null, 10).exercises[0]!] });
    const loaded = await repo.loadAll(db);
    expect(loaded.active).toBeNull();
    expect(loaded.workouts[0]?.exercises[0]?.sets.map((s) => s.reps)).toEqual([10, 10]);

    await repo.deleteWorkout(db, "w1");
    expect(db.raw.prepare("SELECT COUNT(*) AS n FROM workout_sets").get()).toEqual({ n: 0 });
    expect((await repo.loadAll(db)).workouts).toEqual([]);
  });

  it("deletes a routine and its exercises", async () => {
    const db = memoryDb();
    await repo.migrate(db);
    await repo.saveRoutine(db, routine, 0);
    await repo.deleteRoutine(db, "r1");
    expect(db.raw.prepare("SELECT COUNT(*) AS n FROM routine_exercises").get()).toEqual({ n: 0 });
  });
});

it("upgrades an older database without losing sets, and keeps goals", async () => {
  const db = memoryDb();
  await repo.migrate(db);
  await repo.saveWorkout(db, workout("old", "2026-12-25T11:00:00.000Z"));
  // Back to how version 1 looked.
  db.raw.exec(`DROP TABLE posts; DROP TABLE day_logs; ALTER TABLE workouts DROP COLUMN goal_sets; ALTER TABLE workout_sets DROP COLUMN goal_weight_kg;
    ALTER TABLE workout_sets DROP COLUMN goal_reps; ALTER TABLE workout_sets DROP COLUMN goal_seconds; PRAGMA user_version = 1`);
  await repo.migrate(db);
  expect((await repo.loadAll(db)).workouts).toEqual([workout("old", "2026-12-25T11:00:00.000Z")]);

  const planned = { ...workout("new", "2026-12-26T11:00:00.000Z"), goalSets: 3 };
  planned.exercises[0]!.sets[1]!.goal = { weightKg: 65, reps: 8, seconds: null };
  await repo.saveWorkout(db, planned);
  expect((await repo.loadAll(db)).workouts.find((w) => w.id === "new")).toEqual(planned);
});

it("saves, changes and deletes a day's body and food numbers", async () => {
  const db = memoryDb();
  await repo.migrate(db);
  const day = { ...emptyDay("2026-12-28"), weightKg: 64.5, waterMl: 500 };
  await repo.saveDay(db, emptyDay("2026-12-27"));
  await repo.saveDay(db, day);
  await repo.saveDay(db, { ...day, proteinG: 90 });
  expect((await repo.loadAll(db)).days).toEqual([{ ...day, proteinG: 90 }, emptyDay("2026-12-27")]);
  await repo.deleteDay(db, "2026-12-28");
  expect((await repo.loadAll(db)).days.map((d) => d.id)).toEqual(["2026-12-27"]);
});

it("saves, replaces and deletes posts, and swaps them with the rest of the data", async () => {
  const db = memoryDb();
  await repo.migrate(db);
  const post = { id: "p1", workoutId: "w1", caption: "Leg day", photos: ["a.jpg", "b.jpg"], createdAt: "2026-12-26T11:00:00.000Z" };
  await repo.savePost(db, post);
  await repo.savePost(db, { ...post, id: "p2", createdAt: "2026-12-27T11:00:00.000Z" });
  expect((await repo.loadAll(db)).posts.map((p) => p.id)).toEqual(["p2", "p1"]);
  await repo.deletePost(db, "p2");
  expect((await repo.loadAll(db)).posts).toEqual([post]);
});

it("adds calories to a database that has body and food already", async () => {
  const db = memoryDb();
  await repo.migrate(db);
  await repo.saveDay(db, { ...emptyDay("2026-12-28"), proteinG: 90 });
  db.raw.exec("ALTER TABLE day_logs DROP COLUMN energy_kcal; ALTER TABLE posts DROP COLUMN audience; PRAGMA user_version = 4");
  await repo.migrate(db);
  const day = { ...emptyDay("2026-12-28"), proteinG: 90 };
  expect((await repo.loadAll(db)).days).toEqual([day]);
  await repo.saveDay(db, { ...day, energyKcal: 650 });
  expect((await repo.loadAll(db)).days).toEqual([{ ...day, energyKcal: 650 }]);
});

it("remembers who a post is for, and keeps posts from before that", async () => {
  const db = memoryDb();
  await repo.migrate(db);
  const post = { id: "p1", workoutId: "w1", caption: "Leg day", photos: [], createdAt: "2026-12-26T11:00:00.000Z" };
  await repo.savePost(db, post);
  db.raw.exec("ALTER TABLE posts DROP COLUMN audience; PRAGMA user_version = 5");
  await repo.migrate(db);
  const family = { ...post, id: "p2", workoutId: "w2", createdAt: "2026-12-27T11:00:00.000Z", audience: { spaces: ["family"], people: ["ravi"] } };
  await repo.savePost(db, family);
  expect((await repo.loadAll(db)).posts).toEqual([family, post]);
});
