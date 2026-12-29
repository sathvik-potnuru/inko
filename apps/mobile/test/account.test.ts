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
  rows: { workouts: [], routines: [], profiles: [], day_logs: [] } as Record<string, any[]>,
  sessions: new Map<string, any>(),
  guestsMade: 0,
  failDownload: false,
  /** Who left their spaces. */
  left: [] as string[],
  saved: [] as { userId: string; name: string; p: any }[],
  /** Names in the photo bucket. */
  photos: [] as string[],
  /** Who is using Google's page, and what our app asked for. */
  google: null as { email: string; asked: { linkTo: string | null; prompt?: string }[]; ended: string[]; /** Where Supabase was told to send the person. */ back?: string; /** How far Supabase's clock is ahead of the phone's, in ms. */ ahead: number } | null,
}));

vi.mock("../src/lib/photos", () => ({ sweepPhotos: () => {}, photoUri: (p: string) => p }));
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
    const bucket = {
      list: (folder: string) =>
        online(() => {
          const inside = cloud.photos.filter((p) => p.startsWith(`${folder}/`)).map((p) => p.slice(folder.length + 1).split("/")[0]!);
          return { data: [...new Set(inside)].map((name) => ({ name })), error: null };
        }),
      remove: (names: string[]) =>
        online(() => {
          cloud.photos = cloud.photos.filter((p) => !names.includes(p));
          return { error: null };
        }),
    };
    return {
      from: query,
      storage: { from: () => bucket },
      rpc: (name: string, { p }: any = {}) =>
        online(() => {
          if (name === "leave_all_friends") return { error: null };
          if (name === "leave_all_spaces") {
            cloud.left.push(user()!.id);
            return { error: null };
          }
          if (name === "delete_my_account") {
            const { id } = user()!;
            cloud.users = cloud.users.filter((u) => u.id !== id);
            for (const table of Object.keys(cloud.rows)) cloud.rows[table] = cloud.rows[table]!.filter((r) => r.owner !== id);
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
        signOut: async () => {
          if (slot === "inko-google") cloud.google!.ended.push(user()!.id);
          cloud.sessions.delete(slot);
          return { error: null };
        },
        signInWithOAuth: ({ options }: any) =>
          online(() => {
            cloud.google!.asked.push({ linkTo: null, prompt: options.queryParams?.prompt });
            cloud.google!.back = options.redirectTo;
            return { data: { url: "https://accounts.google.example/" }, error: null };
          }),
        linkIdentity: ({ options }: any) =>
          online(() => {
            cloud.google!.asked.push({ linkTo: user()!.id, prompt: options.queryParams?.prompt });
            return { data: { url: "https://accounts.google.example/" }, error: null };
          }),
        exchangeCodeForSession: (code: string) =>
          online(() => {
            if (code !== "good") return no(new ApiError("flow_state_not_found"));
            const { email, asked } = cloud.google!;
            const { linkTo } = asked.at(-1)!;
            if (linkTo) return open(Object.assign(cloud.users.find((u) => u.id === linkTo)!, { email, is_anonymous: false }));
            let u: any = cloud.users.find((x) => x.email === email);
            if (u?.password) {
              // What `..._google_accounts.sql` does, and what Supabase tells the app about it.
              // It never changes the times of a link again.
              delete u.password;
              const at = new Date(Date.now() + cloud.google!.ahead).toISOString();
              u.identities = [{ provider: "email", created_at: at, last_sign_in_at: at }, { provider: "google", created_at: at, last_sign_in_at: at }];
            }
            if (!u) cloud.users.push((u = { id: `google-${email}`, email, is_anonymous: false }));
            const answer = open(u);
            Object.assign(answer.data.session, { expires_in: 3600, expires_at: Math.floor((Date.now() + cloud.google!.ahead) / 1000) + 3600 });
            return answer;
          }),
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
/** Which device this is, what it keeps on its disk, and the browser window on top of the app. */
const device = vi.hoisted(() => ({
  platform: { OS: "web" },
  disk: new Map<string, string>(),
  /** What happens in the window: the link it ends with, or null if the person closes it. */
  window: vi.fn<(url: string, back: string) => string | null>(),
  opened: vi.fn<(page: string) => void>(),
}));
vi.mock("react-native", () => ({ Platform: device.platform, AppState: { addEventListener: () => ({ remove() {} }) } }));
vi.mock("expo-sqlite/kv-store", () => ({
  default: {
    getItemSync: (k: string) => device.disk.get(k) ?? null,
    setItemSync: (k: string, v: string) => void device.disk.set(k, v),
    removeItemSync: (k: string) => device.disk.delete(k),
    getAllKeysSync: () => [...device.disk.keys()],
  },
}));
vi.mock("expo-linking", () => ({ createURL: (path: string) => `inko://${path}` }));
vi.mock("expo-router", () => ({ router: { push: device.opened } }));
vi.mock("expo-web-browser", () => ({
  openAuthSessionAsync: async (page: string, back: string) => {
    const url = device.window(page, back);
    return url === null ? { type: "dismiss" } : { type: "success", url };
  },
}));
vi.mock("expo-crypto", async () => {
  const { webcrypto } = await import("node:crypto");
  return {
    CryptoDigestAlgorithm: { SHA256: "SHA-256" },
    digest: (name: string, data: Uint8Array<ArrayBuffer>) => webcrypto.subtle.digest(name, data),
    getRandomValues: webcrypto.getRandomValues.bind(webcrypto),
    randomUUID: webcrypto.randomUUID.bind(webcrypto),
  };
});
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

const { boot, reload, replaceAll } = await import("../src/db/persist");
const { checkForm, createAccount, deleteMyAccount, logOut, signIn, signInAgain } = await import("../src/lib/account");
const { download } = await import("../src/lib/download");
const { finishGoogle, startGoogle } = await import("../src/lib/google");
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
  Object.assign(cloud, { online: true, users: [], rows: { workouts: [], routines: [], profiles: [], day_logs: [] }, guestsMade: 0, failDownload: false, saved: [], left: [], google: null });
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

  it("brings the account's body and food numbers, and adds the phone's", async () => {
    ravi();
    cloud.rows.day_logs = [{ owner: "ravi", day: "2026-12-20", weight_kg: "80.50" }];
    state().logDay("2026-12-20", { weightKg: 64, proteinG: 50 });
    await signIn("ravi@example.com", "correct horse", true);
    expect(state().days).toMatchObject([{ id: "2026-12-20", weightKg: 80.5, proteinG: 50 }]);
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

  it("clears the reminders for good, and signing in keeps them", async () => {
    ravi();
    const reminders = { on: true, days: [0, 3], time: 570, tone: "plain" as const };
    useStore.setState({ reminders });
    await signIn("ravi@example.com", "correct horse", true);
    await reload();
    expect(state().reminders).toEqual(reminders);
    await logOut();
    await reload(); // What a restart would show.
    expect(state().reminders.on).toBe(false);
  });

  it("keeps this phone's own settings, here and when signing in", async () => {
    const own = { theme: "dark", looks: { light: "nord", dark: { bg: "#1D1D1D", text: "#FFFFFF", accent: "#339CFF" } }, lettering: { font: "lora", style: "bold", size: "large" }, speakReplies: false, voice: "female", doubleCheck: false } as const;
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

describe("deleting my account", () => {
  it("deletes it in Supabase too, and only this person's", async () => {
    ravi();
    cloud.rows.workouts!.push(cloudWorkout("someone else", "x", "2026-12-01"));
    await signIn("ravi@example.com", "correct horse", true);
    const me = cloud.sessions.get("main").user.id;
    cloud.photos = [`${me}/w1/a.jpg`, `${me}/w1/b.jpg`, `${me}/w2/a.jpg`, "someone else/x/a.jpg"];
    expect(await deleteMyAccount()).toEqual({ ok: true });
    expect(cloud.photos).toEqual(["someone else/x/a.jpg"]);
    expect(cloud.rows.workouts!.map((w) => w.owner)).toEqual(["someone else"]);
    expect(cloud.rows.profiles).toEqual([]);
    expect(names()).toEqual([]);
    expect(state().accountEmail).toBeNull();
    expect(cloud.sessions.has("main")).toBe(false);
    // The email is free again, and the old password is gone with it.
    expect(await signIn("ravi@example.com", "correct horse", true)).toMatchObject({ problem: "wrongLogin" });
    expect(await createAccount("ravi@example.com", "another password")).toEqual({ ok: true });
  });

  it("deletes a guest completely, so nobody is left behind", async () => {
    guestLogs(workout("mine", "2026-12-26T10:00:00.000Z"));
    await ensureLogin();
    expect(await deleteMyAccount()).toEqual({ ok: true });
    expect(cloud.users).toEqual([]);
    expect(names()).toEqual([]);
  });

  it("deletes nothing without internet", async () => {
    ravi();
    await signIn("ravi@example.com", "correct horse", true);
    cloud.online = false;
    expect(await deleteMyAccount()).toMatchObject({ ok: false });
    expect(names()).toHaveLength(2);
  });
});

describe("Google", () => {
  const kept = new Map<string, string>();
  const went = vi.fn<(url: string) => void>();
  const never = async (): Promise<boolean | null> => {
    throw new Error("Nothing should be asked");
  };
  /** Someone picks this account on Google's page, and comes back with a code. */
  const comeBack = (ask = never, address = "?code=good") => finishGoogle(`https://inko.example/google${address}`, ask);
  const using = (email: string) => (cloud.google = { email, asked: [], ended: [], ahead: 0 });

  beforeEach(() => {
    kept.clear();
    went.mockReset();
    vi.stubGlobal("location", { origin: "https://inko.example", assign: went });
    // Object.keys on the real one lists what it holds, so this one does too.
    vi.stubGlobal(
      "sessionStorage",
      new Proxy({} as Storage, {
        get: (_, name) => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) })[name as string],
        ownKeys: () => [...kept.keys()],
        getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
      }),
    );
  });

  it("makes a new account on an empty phone, without making a guest first", async () => {
    using("new@example.com");
    expect(await startGoogle("signin")).toBeNull();
    expect(went).toHaveBeenCalledWith("https://accounts.google.example/");
    expect(cloud.google!.asked).toEqual([{ linkTo: null, prompt: "select_account" }]);
    expect(await comeBack()).toMatchObject({ state: "done" });
    expect(state()).toMatchObject({ accountEmail: "new@example.com", profile: { name: "" } });
    expect(state().routines.map((r) => r.name)).toEqual(["Push 1", "Pull 1", "Legs"]);
    expect(cloud.guestsMade).toBe(0);
  });

  it.each([
    ["the same time", 0],
    ["a phone that is an hour behind", 3_600_000],
    ["a phone that is an hour ahead", -3_600_000],
  ])("says only once that Google was added to an account: %s", async (_name, ahead) => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-27T10:00:00Z") });
    try {
      ravi();
      using("ravi@example.com");
      cloud.google!.ahead = ahead;
      const joined: boolean[] = [];
      for (let i = 0; i < 3; i++) {
        await startGoogle("signin");
        vi.advanceTimersByTime(i === 0 ? 120_000 : 3_000); // Typing the password at Google takes a while.
        const end = await comeBack();
        joined.push(end.state === "done" && end.joined);
        await logOut();
        vi.advanceTimersByTime(10_000);
      }
      expect(joined).toEqual([true, false, false]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("downloads everything of someone who already has an account", async () => {
    ravi();
    using("ravi@example.com");
    await startGoogle("signin");
    expect(await comeBack()).toMatchObject({ state: "done" });
    expect(names()).toEqual(["ravi-new", "ravi-old"]);
    expect(state().accountEmail).toBe("ravi@example.com");
    expect((await ensureLogin())!.userId).toBe("ravi");
  });

  it("keeps a guest's user ID and workouts when they create an account", async () => {
    guestLogs(workout("mine", "2026-12-26T10:00:00.000Z"));
    const { userId } = (await ensureLogin())!;
    using("asha@example.com");
    await startGoogle("create");
    expect(cloud.google!.asked).toEqual([{ linkTo: userId, prompt: "select_account" }]);
    expect(await comeBack()).toMatchObject({ state: "done" });
    expect((await ensureLogin())!.userId).toBe(userId);
    expect(names()).toEqual(["mine"]);
    expect(state().accountEmail).toBe("asha@example.com");
    expect(cloud.left).toEqual([]);
  });

  it.each(["identity_already_exists", "email_exists"])("signs a guest in to the account their Google already has: %s", async (code) => {
    ravi();
    guestLogs(workout("mine", "2026-12-26T10:00:00.000Z"));
    const guest = (await ensureLogin())!.userId;
    using("ravi@example.com");
    await startGoogle("create");
    expect(await comeBack(never, `?error=server_error&error_code=${code}`)).toEqual({ state: "leaving" });
    expect(cloud.google!.asked.at(-1)).toEqual({ linkTo: null, prompt: undefined });
    const ask = vi.fn(async () => true);
    expect(await comeBack(ask)).toMatchObject({ state: "done" });
    expect(ask).toHaveBeenCalledWith(1);
    expect(names()).toEqual(["mine", "ravi-new", "ravi-old"]);
    expect(state().workouts[0]!.id).not.toBe("mine");
    expect(cloud.left).toEqual([guest]);
  });

  it("changes nothing if the person stops at the question about their workouts", async () => {
    ravi();
    guestLogs(workout("mine", "2026-12-26T10:00:00.000Z"));
    const guest = (await ensureLogin())!.userId;
    using("ravi@example.com");
    await startGoogle("signin");
    expect(await comeBack(async () => null)).toEqual({ state: "stopped", mode: "signin" });
    expect(names()).toEqual(["mine"]);
    expect(state().accountEmail).toBeNull();
    expect((await ensureLogin())!.userId).toBe(guest);
    expect(cloud.google!.ended).toEqual(["ravi"]);
  });

  it.each([
    ["the download fails", () => (cloud.failDownload = true), "?code=good"],
    ["the code is wrong", () => {}, "?code=old"],
    ["Google has a problem", () => {}, "#error=server_error"],
  ])("changes nothing if %s", async (_name, breakIt, address) => {
    ravi();
    guestLogs(workout("mine", "2026-12-26T10:00:00.000Z"));
    const guest = (await ensureLogin())!.userId;
    using("ravi@example.com");
    await startGoogle("signin");
    breakIt();
    expect(await comeBack(never, address)).toMatchObject({ state: "failed", mode: "signin", result: { problem: "googleFailed" } });
    expect(names()).toEqual(["mine"]);
    expect((await ensureLogin())!.userId).toBe(guest);
  });

  it("goes back quietly if the person cancels on Google's page", async () => {
    using("ravi@example.com");
    await startGoogle("signin");
    expect(await comeBack(never, "?error=access_denied")).toEqual({ state: "stopped", mode: "signin" });
  });

  it("does nothing when the address is opened again, or by hand", async () => {
    ravi();
    using("ravi@example.com");
    await startGoogle("signin");
    await comeBack();
    expect(await comeBack()).toEqual({ state: "stopped", mode: null });
    expect(names()).toEqual(["ravi-new", "ravi-old"]);
    expect([...kept.keys()]).toEqual([]);
  });

  it("signs in again without downloading, and sends what was waiting", async () => {
    ravi();
    using("Ravi@example.com");
    await signIn("ravi@example.com", "correct horse", true);
    cloud.users[0]!.email = "Ravi@example.com"; // Capitals don't make it another account.
    cloud.sessions.delete("main");
    useStore.setState((s) => ({ workouts: [workout("later", "2026-12-26T10:00:00.000Z"), ...s.workouts], syncQueue: [{ kind: "workout", id: "later" }] }));
    cloud.failDownload = true;
    await startGoogle("again");
    expect(await comeBack()).toMatchObject({ state: "done" });
    await vi.waitFor(() => expect(cloud.saved.map((s) => [s.userId, s.p.id])).toEqual([["ravi", "later"]]));
  });

  it("never puts someone else's login on this person's phone", async () => {
    ravi();
    await signIn("ravi@example.com", "correct horse", true);
    cloud.sessions.delete("main");
    using("someone@example.com");
    await startGoogle("again");
    expect(await comeBack()).toMatchObject({ state: "failed", mode: "again", result: { problem: "otherAccount" } });
    expect(cloud.sessions.has("main")).toBe(false);
    expect(cloud.google!.ended).toEqual(["google-someone@example.com"]);
    expect(state().accountEmail).toBe("ravi@example.com");
  });
});

describe.each(["android", "ios"])("Google in the app: %s", (os) => {
  const never = async (): Promise<boolean | null> => {
    throw new Error("Nothing should be asked");
  };
  const using = (email: string) => (cloud.google = { email, asked: [], ended: [], ahead: 0 });
  /** The page the app opened from the link: Android does it by itself, and on an iPhone we do. */
  const page = () => (os === "ios" ? `inko:/${device.opened.mock.lastCall![0]}` : (device.window.mock.results.at(-1)!.value as string));

  beforeEach(() => {
    device.platform.OS = os;
    device.disk.clear();
    device.window.mockReset().mockReturnValue("inko://google?code=good");
    device.opened.mockReset();
    vi.stubGlobal("location", undefined);
    vi.stubGlobal("sessionStorage", undefined);
    return () => {
      device.platform.OS = "web";
    };
  });

  it("opens Google in a window that comes back to the app", async () => {
    ravi();
    using("ravi@example.com");
    expect(await startGoogle("signin")).toBeNull();
    expect(device.window).toHaveBeenCalledWith("https://accounts.google.example/", "inko://google");
    expect(cloud.google!.back).toBe("inko://google");
    // Opening it here too would use Google's code twice on Android.
    expect(device.opened).toHaveBeenCalledTimes(os === "ios" ? 1 : 0);
    expect(await finishGoogle(page(), never)).toMatchObject({ state: "done" });
    expect(names()).toEqual(["ravi-new", "ravi-old"]);
    expect([...device.disk.keys()]).toEqual([]);
  });

  it("keeps a guest's user ID and workouts", async () => {
    guestLogs(workout("mine", "2026-12-26T10:00:00.000Z"));
    const { userId } = (await ensureLogin())!;
    using("asha@example.com");
    await startGoogle("create");
    expect(await finishGoogle(page(), never)).toMatchObject({ state: "done" });
    expect((await ensureLogin())!.userId).toBe(userId);
    expect(names()).toEqual(["mine"]);
  });

  it("changes nothing if the person closes the window, and leaves no login behind", async () => {
    guestLogs(workout("mine", "2026-12-26T10:00:00.000Z"));
    const guest = (await ensureLogin())!.userId;
    using("asha@example.com");
    device.window.mockReturnValue(null);
    expect(await startGoogle("create")).toBeNull();
    expect(device.opened).not.toHaveBeenCalled();
    expect((await ensureLogin())!.userId).toBe(guest);
    expect(device.disk.has("inko-google")).toBe(false);
  });

  it("still signs in if the phone says the window closed just before it opens our link", async () => {
    ravi();
    using("ravi@example.com");
    device.window.mockReturnValue(null);
    await startGoogle("signin");
    expect(await finishGoogle("inko://google?code=good", never)).toMatchObject({ state: "done" });
    expect(state().accountEmail).toBe("ravi@example.com");
  });

  it("asks Google again for a guest whose Google account already has an Inko account", async () => {
    ravi();
    guestLogs(workout("mine", "2026-12-26T10:00:00.000Z"));
    await ensureLogin();
    using("ravi@example.com");
    device.window.mockReturnValueOnce("inko://google?error=server_error&error_code=email_exists#error=server_error");
    await startGoogle("create");
    expect(await finishGoogle(page(), never)).toEqual({ state: "leaving" });
    expect(await finishGoogle(page(), async () => true)).toMatchObject({ state: "done" });
    expect(names()).toEqual(["mine", "ravi-new", "ravi-old"]);
  });

  it("goes back to the form if that second window is closed", async () => {
    guestLogs(workout("mine", "2026-12-26T10:00:00.000Z"));
    await ensureLogin();
    using("ravi@example.com");
    device.window.mockReturnValueOnce("inko://google?error=server_error&error_code=email_exists").mockReturnValueOnce(null);
    await startGoogle("create");
    expect(await finishGoogle(page(), never)).toEqual({ state: "stopped", mode: "create" });
    expect(names()).toEqual(["mine"]);
  });

  it("gives Supabase the phone's secure random numbers, because a phone has no crypto of its own", async () => {
    vi.stubGlobal("crypto", undefined);
    using("ravi@example.com");
    await startGoogle("signin");
    expect(crypto.getRandomValues(new Uint8Array(8)).some((n) => n > 0)).toBe(true);
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("abc"));
    expect(Buffer.from(hash).toString("hex")).toMatch(/^ba7816bf/);
  });
});
