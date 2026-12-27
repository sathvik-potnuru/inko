/**
 * Accounts, from the app's side. Supabase is replaced by a small stand-in with
 * users and rows, so these check that nobody loses or repeats a workout.
 */
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Workout } from "../src/lib/types";

process.env.EXPO_PUBLIC_SUPABASE_URL = "https://inko.supabase.co";
process.env.EXPO_PUBLIC_SUPABASE_KEY = "publishable";

/** The stand-in for Supabase: its users, and what each client is signed in as. */
const cloud = vi.hoisted(() => ({
  online: true,
  users: [] as { id: string; email?: string; password?: string; is_anonymous: boolean }[],
  rows: { workouts: [], routines: [], profiles: [] } as Record<string, any[]>,
  sessions: new Map<string, any>(),
  guestsMade: 0,
  failDownload: false,
  /** Who left their spaces. */
  left: [] as string[],
  saved: [] as { userId: string; name: string; p: any }[],
}));

vi.mock("../src/lib/photos", () => ({ sweepPhotos: () => {} }));
vi.mock("@supabase/supabase-js", () => {
  class Offline extends Error {}
  class ApiError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  const createClient = (_url: string, _key: string, { auth }: any) => {
    const slot = auth.storageKey ?? "main";
    const user = () => cloud.users.find((u) => u.id === cloud.sessions.get(slot)?.user.id);
    const open = (u: any) => {
      const session = { user: u, access_token: `token-${u.id}`, refresh_token: "r" };
      cloud.sessions.set(slot, session);
      return { data: { session, user: u }, error: null };
    };
    const no = (error: Error) => ({ data: { session: null, user: null }, error });
    const online = async <T,>(answer: () => T) => {
      await new Promise((r) => setTimeout(r, 1));
      return cloud.online ? answer() : (no(new Offline("offline")) as T);
    };
    const query = (table: string) => {
      let rows = () => cloud.rows[table]!.filter((r) => r.owner === user()?.id);
      const q: any = {
        select: () => q,
        order: () => q,
        range: (from: number, to: number) =>
          online(() => (cloud.failDownload ? { data: null, error: { message: "timeout" } } : { data: rows().slice(from, to + 1), error: null })),
        maybeSingle: () => online(() => ({ data: rows()[0] ?? null, error: null })),
        delete: () => ({
          eq: (_column: string, id: string) =>
            online(() => {
              cloud.rows[table] = cloud.rows[table]!.filter((r) => r.owner !== id);
              return { error: null };
            }),
        }),
        upsert: async () => ({ error: null }),
      };
      return q;
    };
    return {
      from: query,
      rpc: (name: string, { p }: any = {}) =>
        online(() => {
          if (name === "leave_all_spaces") {
            cloud.left.push(user()!.id);
            return { error: null };
          }
          cloud.saved.push({ userId: user()!.id, name, p });
          return { error: null };
        }),
      auth: {
        getSession: async () => ({ data: { session: cloud.sessions.get(slot) ?? null }, error: null }),
        signInAnonymously: () =>
          online(() => {
            const u = { id: `guest${++cloud.guestsMade}`, is_anonymous: true };
            cloud.users.push(u);
            return open(u);
          }),
        signUp: ({ email, password }: any) =>
          online(() => {
            if (cloud.users.some((u) => u.email === email)) return no(new ApiError("user_already_exists"));
            const u = { id: `user-${email}`, email, password, is_anonymous: false };
            cloud.users.push(u);
            return open(u);
          }),
        updateUser: (change: any) =>
          online(() => {
            if (cloud.users.some((u) => u.email === change.email)) return no(new ApiError("email_exists"));
            return { data: { user: Object.assign(user()!, change, { is_anonymous: false }) }, error: null };
          }),
        signInWithPassword: ({ email, password }: any) =>
          online(() => {
            const u = cloud.users.find((x) => x.email === email && x.password === password);
            return u ? open(u) : no(new ApiError("invalid_credentials"));
          }),
        setSession: (session: any) => online(() => open(session.user)),
        signOut: async () => (cloud.sessions.delete(slot), { error: null }),
        refreshSession: async () => ({ data: { session: cloud.sessions.get(slot) ?? null }, error: null }),
      },
    };
  };
  return {
    createClient,
    isAuthRetryableFetchError: (e: unknown) => e instanceof Offline,
    isAuthApiError: (e: unknown) => e instanceof ApiError,
    isAuthWeakPasswordError: () => false,
  };
});

let nextId = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `new${++nextId}` }));
vi.mock("react-native", () => ({ Platform: { OS: "web" }, AppState: { addEventListener: () => ({ remove() {} }) } }));
vi.mock("expo-sqlite/kv-store", () => ({ default: {} }));
const phoneDb = vi.hoisted(() => ({ broken: false }));
vi.mock("expo-sqlite", () => ({
  openDatabaseAsync: async () => {
    const raw = new DatabaseSync(":memory:");
    return {
      execAsync: async (sql: string) => raw.exec(sql),
      runAsync: async (sql: string, params: any[]) => {
        if (phoneDb.broken && sql.startsWith("INSERT INTO workouts")) throw new Error("disk full");
        return raw.prepare(sql).run(...params);
      },
      getAllAsync: async (sql: string, params: any[]) => raw.prepare(sql).all(...params),
      withTransactionAsync: async (task: () => Promise<void>) => {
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
  },
}));

const { boot, replaceAll } = await import("../src/db/persist");
const { checkForm, createAccount, deleteMyData, logOut, signIn, signInAgain } = await import("../src/lib/account");
const { download } = await import("../src/lib/download");
const { ensureLogin, SignedOut, supabase } = await import("../src/lib/supabase");
const { flush } = await import("../src/lib/sync");
const { INITIAL, useStore } = await import("../src/store");
const { sampleRoutines } = await import("../src/lib/sampleRoutines");

const workout = (id: string, startedAt: string, routineId: string | null = null): Workout => ({
  id,
  name: id,
  routineId,
  startedAt,
  endedAt: startedAt,
  notes: "",
  exercises: [{ id: `${id}-e`, exerciseId: "deadlift", restSeconds: 90, notes: "", sets: [{ id: `${id}-s`, type: "normal", weightKg: 100, reps: 5, seconds: null, done: true }] }],
});

/** A workout as Supabase returns it, with its own way of writing times. */
const cloudWorkout = (owner: string, id: string, day: string) => ({
  owner,
  id,
  routine_id: null,
  name: id,
  notes: "",
  started_at: `${day}T10:00:00+00:00`,
  ended_at: `${day}T11:00:00+00:00`,
  workout_exercises: [
    { id: `${id}-b`, position: 1, exercise_id: "back_squat", rest_seconds: 60, notes: "", workout_sets: [] },
    {
      id: `${id}-a`,
      position: 0,
      exercise_id: "deadlift",
      rest_seconds: 90,
      notes: "",
      workout_sets: [
        { id: `${id}-2`, position: 1, set_type: "normal", weight_kg: 102.5, reps: 3, seconds: null, done: true },
        { id: `${id}-1`, position: 0, set_type: "warmup", weight_kg: 60, reps: 8, seconds: null, done: true },
      ],
    },
  ],
});

/** Someone who used Inko on another phone. */
function ravi() {
  cloud.users.push({ id: "ravi", email: "ravi@example.com", password: "correct horse", is_anonymous: false });
  cloud.rows.profiles!.push({ owner: "ravi", display_name: "Ravi", weekly_goal: 5, unit: "lb", default_rest_seconds: 60 });
  cloud.rows.workouts!.push(cloudWorkout("ravi", "ravi-new", "2026-12-20"), cloudWorkout("ravi", "ravi-old", "2026-12-10"));
}

const state = () => useStore.getState();
const names = () => state().workouts.map((w) => w.name);
/** Puts data on the phone as if a guest had logged it. */
const guestLogs = (...workouts: Workout[]) =>
  useStore.setState((s) => ({
    profile: { ...s.profile, name: "Asha" },
    workouts,
    syncQueue: workouts.map((w) => ({ kind: "workout" as const, id: w.id })),
  }));

beforeEach(async () => {
  await boot();
  phoneDb.broken = false;
  Object.assign(cloud, { online: true, users: [], rows: { workouts: [], routines: [], profiles: [] }, guestsMade: 0, failDownload: false, saved: [], left: [] });
  cloud.sessions.clear();
  await replaceAll({ ...INITIAL, routines: sampleRoutines() });
});

describe("finding the login", () => {
  it("makes one guest when syncing and voice ask at the same moment", async () => {
    const [a, b] = await Promise.all([ensureLogin(), ensureLogin()]);
    expect(cloud.guestsMade).toBe(1);
    expect(a).toEqual(b);
  });

  it("never turns someone with an account into a guest", async () => {
    useStore.setState({ accountEmail: "ravi@example.com" });
    await expect(ensureLogin()).rejects.toBeInstanceOf(SignedOut);
    expect(cloud.guestsMade).toBe(0);
  });

  it("can try again after being offline", async () => {
    cloud.online = false;
    await expect(ensureLogin()).rejects.toThrow("offline");
    cloud.online = true;
    expect(await ensureLogin()).toMatchObject({ userId: "guest1" });
  });
});

describe("creating an account", () => {
  it("keeps a guest's user ID and workouts", async () => {
    guestLogs(workout("w1", "2026-12-26T10:00:00.000Z"));
    await flush();
    expect(await createAccount(" asha@example.com ", "long enough")).toEqual({ ok: true });
    expect(cloud.users).toEqual([{ id: "guest1", email: "asha@example.com", password: "long enough", is_anonymous: false }]);
    expect(names()).toEqual(["w1"]);
    expect(state().accountEmail).toBe("asha@example.com");
  });

  it("works from the welcome screen, without making a guest first", async () => {
    expect(await createAccount("asha@example.com", "long enough")).toEqual({ ok: true });
    expect(cloud.guestsMade).toBe(0);
  });

  it("changes nothing when the email is taken", async () => {
    ravi();
    expect(await createAccount("ravi@example.com", "long enough")).toMatchObject({ ok: false, message: expect.stringContaining("Sign in instead") });
    expect(state().accountEmail).toBeNull();
  });

  it("checks the form before sending it", () => {
    expect(checkForm("asha", "long enough", true)).toBe("badEmail");
    expect(checkForm("asha@example.com", "short", true)).toBe("tooShort");
    expect(checkForm("asha@example.com", "short", false)).toBeNull();
    expect(checkForm("asha@example.com", "", false)).toBe("noPassword");
  });
});

describe("signing in", () => {
  it("fills an empty phone, newest first and in the right order", async () => {
    ravi();
    expect(await signIn("ravi@example.com", "correct horse", true)).toEqual({ ok: true });
    expect(names()).toEqual(["ravi-new", "ravi-old"]);
    expect(state().profile).toEqual({ name: "Ravi", weeklyGoal: 5, unit: "lb", defaultRestSeconds: 60 });
    expect(state().workouts[0]).toMatchObject({
      startedAt: "2026-12-20T10:00:00.000Z",
      exercises: [{ exerciseId: "deadlift", sets: [{ type: "warmup", weightKg: 60 }, { weightKg: 102.5 }] }, { exerciseId: "back_squat" }],
    });
    // The new phone's own samples aren't added, and nothing downloaded is sent back.
    expect(state().routines).toEqual([]);
    expect(state().syncQueue).toEqual([]);
  });

  it("adds a guest's workouts with new ids, and uploads them to the account", async () => {
    ravi();
    guestLogs(workout("mine", "2026-12-15T10:00:00.000Z", state().routines[0]!.id));
    await flush();
    cloud.saved = [];
    await signIn("ravi@example.com", "correct horse", true);
    expect(names()).toEqual(["ravi-new", "mine", "ravi-old"]);
    await vi.waitFor(() => expect(state().syncQueue).toEqual([]));
    expect(cloud.saved).toHaveLength(1);
    expect(cloud.saved[0]).toMatchObject({ userId: "ravi", p: { name: "mine" } });
    // The guest can't be used again, so it doesn't stay in anyone's space.
    expect(cloud.left).toEqual(["guest1"]);
    expect(cloud.sessions.get("main").user.id).toBe("ravi");
    const ids = JSON.stringify(cloud.saved[0]!.p);
    expect(ids).not.toMatch(/"mine-e"|"mine-s"|"id":"mine"/);
  });

  it("drops a guest's workouts when asked to, but not one still going", async () => {
    ravi();
    guestLogs(workout("mine", "2026-12-15T10:00:00.000Z"));
    state().startWorkout();
    const going = state().active!.id;
    await signIn("ravi@example.com", "correct horse", false);
    expect(names()).toEqual(["ravi-new", "ravi-old"]);
    expect(state().active!.id).toBe(going);
  });

  it.each([
    ["the password is wrong", "wrong", () => {}],
    ["there's no internet", "correct horse", () => (cloud.online = false)],
    ["the download fails", "correct horse", () => (cloud.failDownload = true)],
    ["the phone can't save it", "correct horse", () => (phoneDb.broken = true)],
  ])("changes nothing when %s", async (_name, password, breakIt) => {
    ravi();
    guestLogs(workout("mine", "2026-12-15T10:00:00.000Z"));
    await flush();
    const before = { ...state() };
    breakIt();
    expect(await signIn("ravi@example.com", password, true)).toMatchObject({ ok: false });
    expect({ ...state() }).toEqual(before);
    expect(cloud.sessions.get("main").user.id).toBe("guest1");
  });

  it("downloads more than one page", async () => {
    ravi();
    cloud.rows.workouts = Array.from({ length: 1201 }, (_, i) => cloudWorkout("ravi", `w${i}`, "2026-12-01"));
    await signIn("ravi@example.com", "correct horse", true);
    expect(new Set(names()).size).toBe(1201);
  });

  it("signs in again without repeating or losing anything", async () => {
    ravi();
    await signIn("ravi@example.com", "correct horse", true);
    cloud.sessions.clear(); // The login was ended on the server.
    useStore.setState((s) => ({ workouts: [workout("later", "2026-12-26T10:00:00.000Z"), ...s.workouts], syncQueue: [{ kind: "workout", id: "later" }] }));
    expect(await signInAgain("wrong")).toMatchObject({ ok: false });
    expect(await signInAgain("correct horse")).toEqual({ ok: true });
    expect(names()).toEqual(["later", "ravi-new", "ravi-old"]);
    expect(cloud.saved.map((s) => [s.userId, s.p.id])).toEqual([["ravi", "later"]]);
  });
});

describe("logging out", () => {
  beforeEach(async () => {
    ravi();
    await signIn("ravi@example.com", "correct horse", true);
  });
  const logSomething = () =>
    useStore.setState((s) => ({ workouts: [workout("later", "2026-12-26T10:00:00.000Z"), ...s.workouts], syncQueue: [{ kind: "workout", id: "later" }] }));

  it("uploads first, then leaves nothing of that person on the phone", async () => {
    logSomething();
    expect(await logOut()).toBe("done");
    expect(cloud.saved.map((s) => s.p.id)).toEqual(["later"]);
    expect(names()).toEqual([]);
    expect(state()).toMatchObject({ accountEmail: null, profile: { name: "" } });
    expect(state().routines.map((r) => r.name)).toEqual(["Push 1", "Pull 1", "Legs"]);
    expect(cloud.sessions.has("main")).toBe(false);
    // Nobody has chosen to be a guest yet.
    await flush();
    expect(cloud.guestsMade).toBe(0);
  });

  it("stops when something can't be uploaded, unless the person insists", async () => {
    logSomething();
    cloud.online = false;
    expect(await logOut()).toBe("unsaved");
    expect(names()).toContain("later");
    expect(cloud.sessions.has("main")).toBe(true);
    expect(await logOut(true)).toBe("done");
    expect(names()).toEqual([]);
  });

  it("keeps this phone's own settings, here and when signing in", async () => {
    const own = { theme: "dark", speakReplies: false, voice: "female", doubleCheck: false } as const;
    useStore.setState(own);
    expect(await logOut()).toBe("done");
    expect(state()).toMatchObject(own);
    await signIn("ravi@example.com", "correct horse", true);
    expect(state()).toMatchObject({ ...own, profile: { name: "Ravi" } });
  });

  it("never deletes the copy in Supabase", async () => {
    await logOut();
    expect(await download(supabase!)).toMatchObject({ workouts: [] }); // Signed out, so nothing is visible.
    expect(cloud.rows.workouts).toHaveLength(2);
  });
});

describe("deleting my data", () => {
  it("deletes the copy in Supabase too, and only this person's", async () => {
    ravi();
    cloud.rows.workouts!.push(cloudWorkout("someone else", "x", "2026-12-01"));
    await signIn("ravi@example.com", "correct horse", true);
    expect(await deleteMyData()).toEqual({ ok: true });
    expect(cloud.rows.workouts!.map((w) => w.owner)).toEqual(["someone else"]);
    expect(cloud.rows.profiles).toEqual([]);
    expect(names()).toEqual([]);
  });

  it("deletes nothing without internet", async () => {
    ravi();
    await signIn("ravi@example.com", "correct horse", true);
    cloud.online = false;
    expect(await deleteMyData()).toMatchObject({ ok: false });
    expect(names()).toHaveLength(2);
  });
});
