/**
 * The demo must never touch anyone's real data. These run it against a real
 * SQLite database and a stand-in for Supabase that remembers every call.
 */
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { INKO_LETTERING } from "../src/lib/lettering";
import { INKO_LOOKS } from "../src/lib/themes";
import type { Routine, Workout } from "../src/lib/types";

process.env.EXPO_PUBLIC_SUPABASE_URL = "https://inko.supabase.co";
process.env.EXPO_PUBLIC_SUPABASE_KEY = "publishable";

const fake = vi.hoisted(() => ({
  os: "ios",
  /** Everything that would have reached Supabase's tables: "save_workout", "delete workouts"… */
  sent: [] as string[],
  /** Tables that were read. */
  read: [] as string[],
  sessions: new Map<string, { user: { id: string }; access_token: string }>(),
  guests: 0,
  opened: 0,
  swept: 0,
  /** When set, sending waits for it. */
  hold: null as Promise<void> | null,
}));
const raw = new DatabaseSync(":memory:");

vi.mock("../src/lib/phoneCrypto", () => ({ addCrypto: () => {} }));
vi.mock("../src/lib/photos", () => ({ sweepPhotos: () => void fake.swept++, photoUri: (p: string) => p }));
vi.mock("../src/lib/id", () => ({ newId: () => crypto.randomUUID() }));
vi.mock("react-native", () => ({
  Platform: { get OS() { return fake.os; } },
  AppState: { addEventListener: () => ({ remove() {} }) },
}));
vi.mock("expo-sqlite/kv-store", () => ({ default: {} }));
vi.mock("@supabase/supabase-js", () => ({
  isAuthRetryableFetchError: () => false,
  isAuthApiError: () => false,
  isAuthWeakPasswordError: () => false,
  createClient: (_url: string, _key: string, { auth }: { auth: { storageKey?: string } }) => {
    const slot = auth.storageKey ?? "main";
    const note = async (what: string) => {
      await fake.hold;
      fake.sent.push(what);
      return { error: null };
    };
    return {
      rpc: (name: string) => note(name),
      from: (table: string) => ({
        upsert: () => note(`save ${table}`),
        delete: () => ({ eq: () => note(`delete ${table}`) }),
        // Only the profile is ever read here: without one, nothing else is downloaded.
        select: () => {
          const read = async () => (fake.read.push(table), { data: null, error: null });
          return { eq: () => ({ maybeSingle: read }), maybeSingle: read };
        },
      }),
      auth: {
        getSession: async () => ({ data: { session: fake.sessions.get(slot) ?? null }, error: null }),
        refreshSession: async () => ({ data: { session: fake.sessions.get(slot) ?? null }, error: null }),
        signInAnonymously: async () => {
          const id = `guest${++fake.guests}`;
          const session = { user: { id }, access_token: `token-${id}` };
          fake.sessions.set(slot, session);
          return { data: { session }, error: null };
        },
      },
    };
  },
}));
vi.mock("expo-sqlite", () => ({
  openDatabaseAsync: async () => {
    fake.opened++;
    return {
      execAsync: async (sql: string) => raw.exec(sql),
      runAsync: async (sql: string, params: any[]) => raw.prepare(sql).run(...params),
      getAllAsync: async (sql: string, params: any[]) => raw.prepare(sql).all(...params),
      withTransactionAsync: async (task: () => Promise<void>) => {
        raw.exec("BEGIN");
        await task();
        raw.exec("COMMIT");
      },
    };
  },
}));

const { boot } = await import("../src/db/persist");
const { enterDemo, leaveDemo, resetDemo, start } = await import("../src/lib/demo");
const { isDemo, markSteps, nextTip, skipStep, useDemo } = await import("../src/lib/demoMode");
const { createSpace } = await import("../src/lib/spaces");
const { ensureLogin, renewToken } = await import("../src/lib/supabase");
const { flush, sync, uploadAll } = await import("../src/lib/sync");
const { useStore } = await import("../src/store");

const count = (table: string) => (raw.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
/** Everything in the phone's database, to see if anything at all changed. */
const everything = () => {
  const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as { name: string }[];
  return JSON.stringify(tables.map(({ name }) => [name, raw.prepare(`SELECT * FROM ${name}`).all()]));
};
/** Time for a background write to happen, if there was one: the workout in progress waits 300 ms. */
const settle = () => new Promise((r) => setTimeout(r, 350));
const mine: Workout = {
  id: "mine", name: "My own", routineId: null, startedAt: "2026-12-20T10:00:00.000Z", endedAt: "2026-12-20T11:00:00.000Z", notes: "",
  exercises: [{ id: "e", exerciseId: "deadlift", restSeconds: 90, notes: "", sets: [{ id: "s", type: "normal", weightKg: 100, reps: 5, seconds: null, done: true }] }],
};

/** Does a bit of everything someone could do in the demo. */
function useIt() {
  const st = useStore.getState();
  st.startWorkout(st.routines[0]!.id);
  const { id, sets } = useStore.getState().active!.exercises[0]!;
  st.updateSet(id, sets[0]!.id, { weightKg: 65, reps: 8 });
  st.toggleSetDone(id, sets[0]!.id);
  st.finishWorkout();
  st.deleteWorkout(useStore.getState().workouts.at(-1)!.id);
  st.deleteRoutine(st.routines[1]!.id);
  st.updateProfile({ name: "Someone else" });
  st.toggleInjury("knee");
  st.logDay("2026-12-28", { weightKg: 70 });
  st.startWorkout();
}

beforeEach(() => {
  fake.sent = [];
  fake.read = [];
  fake.swept = 0;
});

describe("the demo in the installed app", () => {
  beforeEach(async () => {
    fake.os = "ios";
    await start();
    if (isDemo()) await leaveDemo();
    useStore.setState({ workouts: [mine], profile: { ...useStore.getState().profile, name: "Asha" }, accountEmail: "asha@example.com", language: "te", theme: "light" });
    fake.sessions.set("main", { user: { id: "asha" }, access_token: "token-asha" });
    await uploadAll();
    await settle();
    fake.sent = [];
    fake.swept = 0;
  });

  it("starts in the phone's theme, and gives it back from the database after another was tried", async () => {
    const looks = { light: "nord", dark: { bg: "#1D1D1D", text: "#FFFFFF", accent: "#339CFF" } } as const;
    const lettering = { font: "lora", style: "bold", size: "large" } as const;
    useStore.setState({ looks, lettering });
    await settle();
    await enterDemo();
    expect(useStore.getState()).toMatchObject({ looks, lettering });
    useStore.setState({ looks: { light: "gruvbox", dark: "dracula" }, lettering: INKO_LETTERING });
    await settle();
    await leaveDemo();
    expect(useStore.getState()).toMatchObject({ looks, lettering });
  });

  it("changes nothing on the phone and sends nothing, whatever people do in it", async () => {
    const before = everything();
    await enterDemo();
    expect(isDemo()).toBe(true);
    expect(useStore.getState()).toMatchObject({ profile: { name: "Arjun" }, accountEmail: null, language: "te", theme: "light" });
    useIt();
    expect(useStore.getState().syncQueue.length).toBeGreaterThan(0);
    await flush();
    await uploadAll();
    await settle();
    expect(everything()).toBe(before);
    expect(fake.sent).toEqual([]);
    expect(fake.swept).toBe(0);
  });

  it("doesn't download anyone's workouts into it", async () => {
    await sync();
    expect(fake.read).toEqual(["profiles"]); // For real use it does look.
    fake.read = [];
    await enterDemo();
    const before = useStore.getState();
    useStore.setState({ accountEmail: "asha@example.com" }); // Even if an account were set.
    await sync();
    expect(fake.read).toEqual([]);
    expect(useStore.getState().workouts).toBe(before.workouts);
  });

  it("gives everything back on Exit, and then saves again", async () => {
    await enterDemo();
    useIt();
    await leaveDemo();
    expect(isDemo()).toBe(false);
    expect(useStore.getState()).toMatchObject({ profile: { name: "Asha" }, accountEmail: "asha@example.com", active: null, injuries: [], syncQueue: [] });
    expect(useStore.getState().workouts.map((w) => w.id)).toEqual(["mine"]);
    await settle();
    expect(fake.sent).toEqual([]);

    useStore.getState().updateProfile({ name: "Asha R" });
    await flush();
    await settle();
    expect(fake.sent).toEqual(["save profiles"]);
    expect(everything()).toContain("Asha R");
  });

  it("waits for an upload that's still going, so nothing is deleted online", async () => {
    let release = () => {};
    fake.hold = new Promise((r) => (release = r));
    const routine: Routine = { id: "own", name: "Own", notes: "", createdAt: "2026-12-26T10:00:00.000Z", exercises: [] };
    useStore.getState().addRoutines([routine, { ...routine, id: "own2" }]);
    void flush();
    await new Promise((r) => setTimeout(r, 5));
    const entering = enterDemo();
    await new Promise((r) => setTimeout(r, 5));
    expect(isDemo()).toBe(false);
    release();
    fake.hold = null;
    await entering;
    expect(isDemo()).toBe(true);
    expect(fake.sent).toEqual(["save_routine", "save_routine"]);
  });

  it("uses its own guest for voice, and leaves the person's login alone", async () => {
    await enterDemo();
    const guest = await ensureLogin();
    expect(guest?.userId).toMatch(/^guest/);
    expect(await renewToken()).toBe(guest!.token);
    expect(fake.sessions.get("main")?.user.id).toBe("asha");
    await leaveDemo();
    expect((await ensureLogin())?.userId).toBe("asha");
    // The second time it's the same guest.
    await enterDemo();
    expect((await ensureLogin())?.userId).toBe(guest!.userId);
  });

  it("can't reach anyone's spaces", async () => {
    await enterDemo();
    await expect(createSpace("friends", "Gym", true)).rejects.toThrow("aren't part of the demo");
    expect(fake.sent).toEqual([]);
  });

  it("starts over with Reset, and ticks steps only in the demo", async () => {
    markSteps(["set"]);
    expect(useDemo.getState().done).toEqual([]);
    await enterDemo();
    const workouts = useStore.getState().workouts.length;
    useIt();
    skipStep(); // Nothing to skip while it still asks whether to show tips.
    nextTip();
    skipStep();
    markSteps(["fix", "fix", "ask"]);
    markSteps(["ask"]);
    expect(useDemo.getState()).toMatchObject({ done: ["fix", "ask"], skipped: ["set"] });
    resetDemo();
    expect(useDemo.getState()).toMatchObject({ done: [], skipped: [], showing: "hello", praise: false });
    expect(useStore.getState()).toMatchObject({ active: null, profile: { name: "Arjun" }, language: "te" });
    expect(useStore.getState().workouts).toHaveLength(workouts);
  });
});

describe("the demo on the website", () => {
  const tab = new Map<string, string>();
  const at = (pathname: string) => {
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { pathname, assign } });
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => tab.get(k) ?? null, setItem: (k: string, v: string) => void tab.set(k, v), removeItem: (k: string) => void tab.delete(k) });
    useDemo.setState({ on: false, done: [], showing: null }); // The page loaded again.
    return assign;
  };
  beforeEach(() => {
    fake.os = "web";
    tab.clear();
  });

  it("never opens the real database from the link, and stays the demo after a refresh", async () => {
    const opened = fake.opened;
    at("/demo");
    await start();
    expect(isDemo()).toBe(true);
    at("/progress");
    await start();
    expect(isDemo()).toBe(true);
    expect(fake.opened).toBe(opened);
  });

  it("keeps the language picked on the welcome page", async () => {
    const assign = at("/welcome");
    await start();
    const looks = { light: "inko", dark: "dracula" } as const;
    useStore.setState({ language: "hi", theme: "dark", looks });
    await enterDemo();
    expect(assign).toHaveBeenCalledWith("/demo");
    at("/demo");
    useStore.setState({ language: null, theme: "auto", looks: INKO_LOOKS });
    await start();
    expect(useStore.getState()).toMatchObject({ language: "hi", theme: "dark", looks });
  });

  it.each(["/welcome", "/account", "/google", "/reset", "/account/"])("ends when someone opens %s", async (page) => {
    at("/demo");
    await start();
    at(page);
    await start();
    expect(isDemo()).toBe(false);
    expect(tab.size).toBe(0);
  });

  it("opens the real app after Exit, and in tabs that never saw the demo", async () => {
    const assign = at("/demo");
    await start();
    await leaveDemo();
    expect(assign).toHaveBeenCalledWith("/");
    at("/");
    await start();
    expect(isDemo()).toBe(false);
  });

  describe("in the showcase's phone", () => {
    /** The page around the phone: its own window, which the phone can send to Welcome. */
    const inFrame = (pathname: string) => {
      const assign = at(pathname);
      const top = { location: { assign: vi.fn() } };
      vi.stubGlobal("window", { location: { pathname, assign }, self: {}, top });
      return top.location.assign;
    };

    it("is always the demo, dark, without tips, and writes nothing in the tab it shares", async () => {
      const opened = fake.opened;
      inFrame("/demo");
      await start();
      expect(isDemo()).toBe(true);
      expect(useDemo.getState().showing).toBeNull();
      expect(useStore.getState()).toMatchObject({ theme: "dark", profile: { name: "Arjun" } });
      expect(tab.size).toBe(0);
      expect(fake.opened).toBe(opened);
    });

    it("stays the demo on a page that would end it in a tab", async () => {
      inFrame("/welcome");
      await start();
      expect(isDemo()).toBe(true);
    });

    it("starts over, and sends the whole tab to Welcome to start your own", async () => {
      const top = inFrame("/demo");
      await start();
      markSteps(["progress"]);
      resetDemo();
      expect(useDemo.getState()).toMatchObject({ on: true, done: [] });
      await leaveDemo();
      expect(top).toHaveBeenCalledWith("/welcome");
      expect(isDemo()).toBe(true); // The page around it takes over.
    });
  });

  it("survives a broken note in the tab", async () => {
    tab.set("inko-demo-tab", "{oops");
    at("/");
    await start();
    expect(isDemo()).toBe(true);
    expect(useStore.getState().language).toBeNull();
  });
});

it("still opens the database only once for real use", async () => {
  await boot();
  await boot();
  expect(fake.opened).toBe(1);
  expect(count("workouts")).toBeGreaterThan(0);
});
