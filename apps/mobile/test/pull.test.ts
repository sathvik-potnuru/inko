/**
 * Two devices, one account. This device runs the real store and sync. The other
 * one is played by changing the stand-in for Supabase directly.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CustomExercise } from "../src/lib/exercises";
import type { Routine, Workout } from "../src/lib/types";

const cloud = vi.hoisted(() => ({
  tables: {} as Record<string, any[]>,
  clock: 0,
  offline: false,
  noDayLogs: false,
  /** Every request, as "table ids" or "table list". */
  asked: [] as string[],
  /** Runs once, in the middle of a download. */
  during: null as (() => void) | null,
}));
const KEY: Record<string, string> = { workouts: "id", routines: "id", day_logs: "day", profiles: "id" };
const stamp = () => `2026-12-28T10:00:00.${String(++cloud.clock).padStart(6, "0")}+00:00`;

vi.mock("react-native", () => ({ AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } }));
vi.mock("../src/lib/photos", () => ({ photoUri: (p: string) => p }));
vi.mock("../src/lib/posts", () => ({ PostRefused: class extends Error {}, savePost: async () => {}, deletePost: async () => {}, deleteAllPhotos: async () => {} }));
let nextId = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `id${++nextId}` }));
const ensureLogin = vi.hoisted(() => vi.fn());
vi.mock("../src/lib/supabase", () => {
  const failed = () => (cloud.offline ? { data: null, error: { message: "Failed to fetch", code: "" } } : null);
  const put = (table: string, row: any) => {
    const key = KEY[table]!;
    cloud.tables[table] = [...cloud.tables[table]!.filter((r) => r[key] !== row[key]), { ...row, updated_at: stamp() }];
  };
  const from = (table: string) => {
    const filters: ((r: any) => boolean)[] = [];
    let limit = Infinity;
    let sort: string | null = null;
    let deleting = false;
    let label = "list";
    const run = () => {
      const no = failed();
      if (no) return no;
      if (table === "day_logs" && cloud.noDayLogs) return { data: null, error: { message: "no table", code: "PGRST205" } };
      cloud.asked.push(`${table} ${label}`);
      const hit = (r: any) => filters.every((f) => f(r));
      if (deleting) {
        cloud.tables[table] = cloud.tables[table]!.filter((r) => !hit(r));
        return { data: null, error: null };
      }
      const rows = cloud.tables[table]!.filter(hit);
      if (sort) rows.sort((a, b) => (a[sort!] < b[sort!] ? -1 : 1));
      const answer = { data: structuredClone(rows.slice(0, limit)), error: null };
      if (table === "routines") {
        const during = cloud.during;
        cloud.during = null;
        during?.();
      }
      return answer;
    };
    const q: any = {
      select: () => q,
      order: (key: string) => ((sort = key), q),
      limit: (n: number) => ((limit = n), q),
      gt: (key: string, v: string) => (filters.push((r) => r[key] > v), q),
      eq: (key: string, v: string) => (key === "user_id" || filters.push((r) => r[key] === v), q),
      in: (key: string, v: string[]) => ((label = v.join(",")), filters.push((r) => v.includes(r[key])), q),
      delete: () => ((deleting = true), q),
      maybeSingle: async () => {
        const { data, error } = run();
        return { data: data?.[0] ?? null, error };
      },
      upsert: async (row: any) => failed() ?? (put(table, row), { error: null }),
      then: (ok: any, no: any) => Promise.resolve().then(run).then(ok, no),
    };
    return q;
  };
  const rpc = async (name: string, { p }: any) => {
    const no = failed();
    if (no) return no;
    if (name === "save_routine") put("routines", { ...p, routine_exercises: p.exercises.map((e: any, position: number) => ({ ...e, position })) });
    else put("workouts", { ...p, workout_exercises: p.exercises.map((e: any, position: number) => ({ ...e, position, workout_sets: e.sets.map((s: any, i: number) => ({ ...s, position: i, set_type: s.type })) })) });
    return { error: null };
  };
  return { supabase: { from, rpc }, ensureLogin, SignedOut: class SignedOut extends Error {} };
});

const { sync, flush, getSyncStatus } = await import("../src/lib/sync");
const { SignedOut } = await import("../src/lib/supabase");
const { useStore } = await import("../src/store");

const store = () => useStore.getState();
const names = (list: { name: string }[]) => list.map((x) => x.name);

// What the other device does.
const other = {
  workout: (id: string, name: string, day = "28") =>
    (cloud.tables.workouts = [
      ...cloud.tables.workouts!.filter((w) => w.id !== id),
      {
        id, name, updated_at: stamp(), routine_id: null, notes: "", goal_sets: null, started_at: `2026-12-${day}T08:00:00+00:00`, ended_at: `2026-12-${day}T09:00:00+00:00`,
        workout_exercises: [{ id: `${id}-e`, position: 0, exercise_id: "back_squat", rest_seconds: 60, notes: "", workout_sets: [{ id: `${id}-s`, position: 0, set_type: "normal", weight_kg: 80, reps: 5, seconds: null, done: true, goal_weight_kg: null, goal_reps: null, goal_seconds: null }] }],
      },
    ]),
  routine: (id: string, name: string) =>
    (cloud.tables.routines = [...cloud.tables.routines!.filter((r) => r.id !== id), { id, name, updated_at: stamp(), notes: "", created_at: "2026-12-20T08:00:00+00:00", routine_exercises: [] }]),
  day: (day: string, water_ml: number) => (cloud.tables.day_logs = [...cloud.tables.day_logs!.filter((d) => d.day !== day), { day, water_ml, updated_at: stamp() }]),
  profile: (change: object) => (cloud.tables.profiles = [{ ...cloud.tables.profiles![0], ...change, updated_at: stamp() }]),
  remove: (table: string, id: string) => (cloud.tables[table] = cloud.tables[table]!.filter((r) => r[KEY[table]!] !== id)),
};
const routine = (id: string, name: string): Routine => ({ id, name, notes: "", createdAt: "2026-12-26T10:00:00.000Z", exercises: [] });
const mine = (id: string, name: string): CustomExercise => ({ id, name, muscleGroup: "legs", kind: "weight_reps", equipment: "machine" });

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(cloud, { offline: false, noDayLogs: false, asked: [], during: null });
  cloud.tables = { workouts: [], routines: [], day_logs: [], profiles: [{ id: "me", display_name: "Asha", weekly_goal: 4, unit: "kg", default_rest_seconds: 90, custom_exercises: [], updated_at: stamp() }] };
  ensureLogin.mockReset().mockResolvedValue({ userId: "me", token: "t" });
  store().resetAll();
  useStore.setState((s) => ({ profile: { ...s.profile, name: "Asha" }, accountEmail: "asha@example.com" }));
});

describe("changes from another device", () => {
  it("brings in new things, and shows the newest workout first", async () => {
    other.workout("w1", "Push", "26");
    await sync();
    other.workout("w2", "Legs", "27");
    other.routine("r1", "Push 1");
    other.day("2026-12-27", 500);
    await sync();
    expect(names(store().workouts)).toEqual(["Legs", "Push"]);
    expect(store().workouts[0]!.exercises[0]!.sets[0]).toMatchObject({ weightKg: 80, reps: 5, done: true });
    expect(names(store().routines)).toEqual(["Push 1"]);
    expect(store().days).toMatchObject([{ id: "2026-12-27", waterMl: 500 }]);
    expect(store().syncQueue).toEqual([]); // Nothing is sent back.
  });

  it("downloads only what changed, and leaves the store alone when nothing did", async () => {
    other.workout("w1", "Push");
    other.workout("w2", "Legs");
    await sync();
    const before = store();
    cloud.asked = [];
    await sync();
    expect(cloud.asked.filter((a) => !a.endsWith("list"))).toEqual([]);
    expect(store().workouts).toBe(before.workouts);
    expect(store().cloudSeen).toBe(before.cloudSeen);

    other.workout("w2", "Leg day");
    await sync();
    expect(cloud.asked.filter((a) => !a.endsWith("list"))).toEqual(["workouts w2"]);
    expect(names(store().workouts).sort()).toEqual(["Leg day", "Push"]);
  });

  it("removes what was deleted there, with the workout's post", async () => {
    other.workout("w1", "Push");
    other.workout("w2", "Legs");
    other.routine("r1", "Push 1");
    await sync();
    store().addPost({ workoutId: "w1", caption: "Done", photos: [] });
    await flush();
    other.remove("workouts", "w1");
    other.remove("routines", "r1");
    await sync();
    expect(names(store().workouts)).toEqual(["Legs"]);
    expect(store().routines).toEqual([]);
    expect(store().posts).toEqual([]);
  });

  it("finds every workout when there are more than one page", async () => {
    for (let i = 0; i < 1203; i++) other.workout(`w${String(i).padStart(4, "0")}`, `W${i}`);
    await sync();
    expect(store().workouts).toHaveLength(1203);
    await sync();
    expect(store().workouts).toHaveLength(1203);
  });
});

describe("keeping this device's changes", () => {
  it("keeps what was made offline, and sends it when the internet is back", async () => {
    other.routine("r1", "Old name");
    await sync();
    cloud.offline = true;
    store().addRoutines([routine("r1", "My name"), routine("r2", "New here")]);
    await sync();
    expect(names(store().routines)).toEqual(["My name", "New here"]);
    cloud.offline = false;
    other.workout("w1", "Push");
    await sync();
    expect(names(store().routines)).toEqual(["My name", "New here"]);
    expect(names(cloud.tables.routines!)).toEqual(["My name", "New here"]);
    expect(names(store().workouts)).toEqual(["Push"]);
  });

  it("doesn't bring back something deleted here while offline", async () => {
    other.workout("w1", "Push");
    await sync();
    cloud.offline = true;
    store().deleteWorkout("w1");
    await sync();
    cloud.offline = false;
    await sync();
    expect(store().workouts).toEqual([]);
    expect(cloud.tables.workouts).toEqual([]);
  });

  it("keeps a change made in the middle of a download", async () => {
    other.routine("r1", "First");
    await sync();
    other.routine("r1", "Theirs");
    cloud.during = () => store().addRoutines([routine("r1", "Mine"), routine("r2", "Also mine")]);
    await sync();
    expect(names(store().routines)).toEqual(["Mine", "Also mine"]);
    await sync();
    expect(names(cloud.tables.routines!)).toEqual(["Mine", "Also mine"]);
  });

  it("never touches the workout in progress", async () => {
    store().startWorkout();
    const active = store().active;
    other.workout("w1", "Push");
    await sync();
    expect(store().active).toBe(active);
  });
});

describe("when the download can't be trusted", () => {
  it("changes nothing if it fails", async () => {
    other.workout("w1", "Push");
    await sync();
    cloud.offline = true;
    await sync();
    expect(names(store().workouts)).toEqual(["Push"]);
  });

  it("deletes nothing if the account has no profile", async () => {
    other.workout("w1", "Push");
    await sync();
    for (const table of Object.keys(cloud.tables)) cloud.tables[table] = [];
    await sync();
    expect(names(store().workouts)).toEqual(["Push"]);
  });

  it("deletes nothing if the login has ended, and says so", async () => {
    other.workout("w1", "Push");
    await sync();
    cloud.tables.workouts = [];
    ensureLogin.mockRejectedValue(new SignedOut());
    await sync();
    expect(names(store().workouts)).toEqual(["Push"]);
    expect(getSyncStatus()).toEqual({ state: "signed_out" });
  });

  it("keeps the days if the project has no table for them", async () => {
    other.day("2026-12-27", 500);
    await sync();
    cloud.noDayLogs = true;
    await sync();
    expect(store().days).toHaveLength(1);
  });

  it("downloads nothing for a guest", async () => {
    useStore.setState({ accountEmail: null });
    await sync();
    expect(cloud.asked).toEqual([]);
  });
});

describe("the profile", () => {
  it("brings in the other device's settings", async () => {
    await sync();
    other.profile({ weekly_goal: 6, unit: "lb" });
    await sync();
    expect(store().profile).toMatchObject({ weeklyGoal: 6, unit: "lb", name: "Asha" });
  });

  it("doesn't erase an exercise made on the other device when this one changes a setting", async () => {
    await sync();
    other.profile({ custom_exercises: [mine("custom_theirs", "Sled push")] });
    store().updateProfile({ unit: "lb" });
    await sync();
    expect(cloud.tables.profiles![0]).toMatchObject({ unit: "lb", custom_exercises: [{ id: "custom_theirs" }] });
    expect(names(store().customExercises)).toEqual(["Sled push"]);
  });

  it("keeps an exercise off the list once it was removed on either device", async () => {
    other.profile({ custom_exercises: [mine("custom_1", "Sled push")] });
    await sync();
    other.profile({ custom_exercises: [{ ...mine("custom_1", "Sled push"), removed: true }] });
    store().updateProfile({ weeklyGoal: 5 });
    await sync();
    expect(cloud.tables.profiles![0].custom_exercises).toMatchObject([{ removed: true }]);
  });

  it("sends an exercise again that an older version erased from the account", async () => {
    useStore.setState({ customExercises: [mine("custom_1", "Sled push")] });
    await sync();
    expect(names(store().customExercises)).toEqual(["Sled push"]);
    await sync();
    expect(cloud.tables.profiles![0].custom_exercises).toMatchObject([{ id: "custom_1" }]);
    expect(store().syncQueue).toEqual([]);
  });
});
