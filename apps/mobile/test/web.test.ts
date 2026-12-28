/**
 * The website's storage, with several tabs. Each tab is its own copy of the app's
 * code, like in a browser. They share one IndexedDB, and Node's own BroadcastChannel
 * and navigator.locks.
 */
import "fake-indexeddb/auto";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Loaded } from "../src/db/repo";
import type { Routine } from "../src/lib/types";

/** The old SQLite database of this browser, if there is one. */
const old = vi.hoisted(() => ({ exists: false, locked: false, removed: 0, raw: null as any, opened: 0 }));
const cloud = vi.hoisted(() => ({ sent: [] as string[], hold: null as Promise<void> | null, profile: false, workouts: [] as any[], listed: null as (() => Promise<void>) | null }));
const reloaded = vi.hoisted(() => vi.fn());

vi.mock("../src/lib/photos", () => import("../src/lib/photos.web"));
vi.mock("../src/lib/id", () => ({ newId: () => crypto.randomUUID() }));
vi.mock("react-native", () => ({ Platform: { OS: "web" }, AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } }));
vi.mock("expo-sqlite", () => ({
  openDatabaseAsync: async () => {
    old.opened++;
    if (old.locked) throw new Error("Failed to execute 'createSyncAccessHandle': Access Handles cannot be created if there is another open Access Handle");
    const raw = old.raw;
    return {
      execAsync: async (sql: string) => raw.exec(sql),
      runAsync: async (sql: string, params: any[]) => raw.prepare(sql).run(...params),
      getAllAsync: async (sql: string, params: any[]) => raw.prepare(sql).all(...params),
      withTransactionAsync: async (task: () => Promise<void>) => (raw.exec("BEGIN"), await task(), raw.exec("COMMIT")),
      closeAsync: async () => {},
    };
  },
}));
vi.mock("../src/lib/supabase", () => {
  const send = async (what: string) => {
    await cloud.hold;
    cloud.sent.push(what);
    return { data: null, error: null };
  };
  const from = (table: string) => {
    const rows = async () => {
      if (table === "workouts") await cloud.listed?.();
      return { data: table === "workouts" ? cloud.workouts : [], error: null };
    };
    const q: any = {
      select: () => q, order: () => q, limit: () => q, gt: () => q, in: () => q, eq: () => q,
      delete: () => ({ eq: (_: string, id: string) => send(`delete ${table} ${id}`) }),
      upsert: () => send(`save ${table}`),
      maybeSingle: async () => ({ data: cloud.profile ? { display_name: "Asha", weekly_goal: 4, unit: "kg", default_rest_seconds: 90, custom_exercises: [], updated_at: "t1" } : null, error: null }),
      then: (ok: any, no: any) => rows().then(ok, no),
    };
    return q;
  };
  return { supabase: { rpc: (_: string, { p }: any) => send(p.name), from }, ensureLogin: async () => ({ userId: "me", token: "t" }), SignedOut: class extends Error {} };
});

vi.stubGlobal("navigator", {
  locks: navigator.locks,
  storage: {
    getDirectory: async () => ({
      getDirectoryHandle: async () => {
        if (!old.exists) throw new DOMException("none", "NotFoundError");
      },
      removeEntry: async () => {
        if (!old.exists) throw new DOMException("none", "NotFoundError");
        old.removed++;
        old.exists = false;
      },
    }),
  },
});

const open: { close(): void }[] = [];
/** Opens the website in a new tab. */
async function openTab() {
  // Mocked again for each tab: resetModules keeps mocks, and then all tabs would share these two files.
  vi.resetModules();
  vi.doMock("../src/db/open", () => import("../src/db/open.web"));
  vi.doMock("../src/lib/tabs", async () => ({ ...(await import("../src/lib/tabs.web")), startAgain: reloaded }));
  const idb = await import("../src/db/idb");
  const really = idb.openIdb;
  vi.spyOn(idb, "openIdb").mockImplementation(async (name) => {
    const storage = await really(name);
    open.push(storage);
    return storage;
  });
  const { boot, refresh, replaceAll } = await import("../src/db/persist");
  const { useStore, INITIAL } = await import("../src/store");
  const { flush, sync, withSyncPaused } = await import("../src/lib/sync");
  await boot();
  return { get: useStore.getState, set: useStore.setState, refresh, replaceAll, flush, sync, withSyncPaused, INITIAL };
}
type Tab = Awaited<ReturnType<typeof openTab>>;

const names = (list: { name: string }[]) => list.map((x) => x.name);
const routine = (id: string, name: string): Routine => ({ id, name, notes: "", createdAt: "2026-12-26T10:00:00.000Z", exercises: [] });
const settle = () => new Promise((r) => setTimeout(r, 30));
/** Starts a workout in this tab and ticks one set. */
function doSet(tab: Tab, weightKg = 60) {
  if (!tab.get().active) {
    tab.get().startWorkout();
    tab.get().addExercises(["back_squat"]);
  }
  const e = tab.get().active!.exercises[0]!;
  if (e.sets.every((s) => s.done)) tab.get().addSet(e.id);
  const row = tab.get().active!.exercises[0]!;
  const set = row.sets.find((s) => !s.done)!;
  tab.get().updateSet(row.id, set.id, { weightKg, reps: 5 });
  tab.get().toggleSetDone(row.id, set.id);
}
const saved = () => new Promise((r) => setTimeout(r, 340)); // The workout in progress waits 300 ms.

beforeEach(() => {
  Object.assign(old, { exists: false, locked: false, removed: 0, raw: null, opened: 0 });
  Object.assign(cloud, { sent: [], hold: null, profile: false, workouts: [], listed: null });
  reloaded.mockReset();
});
afterEach(async () => {
  await settle();
  for (const storage of open.splice(0)) storage.close();
  await new Promise((done) => (indexedDB.deleteDatabase("inko").onsuccess = done));
});

it("gives each tab its own code, or these tests would prove nothing", async () => {
  await openTab();
  const first = await import("../src/lib/tabs");
  await openTab();
  expect((await import("../src/lib/tabs")).setFreshen).not.toBe(first.setFreshen);
  expect(open).toHaveLength(2);
});

describe("saving in the browser", () => {
  it("gives everything back after a reload, without loading SQLite", async () => {
    const a = await openTab();
    expect(names(a.get().routines)).toEqual(["Push 1", "Pull 1", "Legs"]);
    doSet(a);
    a.get().finishWorkout();
    a.get().addPost({ workoutId: a.get().workouts[0]!.id, caption: "Done", photos: ["data:image/jpeg;base64,AA"] });
    a.get().logDay("2026-12-28", { weightKg: 64.5 });
    a.get().updateProfile({ name: "Asha", unit: "lb" });
    a.get().toggleInjury("knee");
    a.get().saveCustomExercise({ name: "Sled push", muscleGroup: "legs", kind: "weight_reps", equipment: "machine" });
    a.get().deleteRoutine(a.get().routines[1]!.id);
    doSet(a, 80);
    await saved();

    const b = await openTab();
    const data = ({ profile, routines, workouts, active, posts, days, injuries, customExercises, syncQueue, rest }: any) => ({ profile, routines, workouts, active, posts, days, injuries, customExercises, syncQueue, rest });
    expect(data(b.get())).toEqual(data(a.get()));
    expect(b.get().active!.exercises[0]!.sets[0]).toMatchObject({ weightKg: 80, done: true });
    expect(old.opened).toBe(0);
  });

  it("adds the sample routines once when two tabs start together", async () => {
    const a = await openTab();
    a.get().deleteRoutine(a.get().routines[0]!.id);
    await settle();
    const b = await openTab();
    expect(names(b.get().routines)).toEqual(["Pull 1", "Legs"]);
  });
});

it("keeps the person's own colours and font after a reload, in other tabs and after logging out", async () => {
  const a = await openTab();
  const b = await openTab();
  const { INKO_LOOKS, parseLooks } = await import("../src/lib/themes");
  const looks = parseLooks(JSON.stringify({ light: "inko", dark: "nord" }));
  expect(looks).not.toEqual(INKO_LOOKS);
  const lettering = { font: "lora", style: "bold", size: "large" } as const;
  a.set({ looks, lettering });
  await vi.waitFor(() => expect(b.get()).toMatchObject({ looks, lettering }));
  await a.replaceAll({ ...a.INITIAL, looks, lettering });
  expect((await openTab()).get()).toMatchObject({ looks, lettering });
});

describe("moving from SQLite", () => {
  const repo = () => import("../src/db/repo");
  /** What the old website had saved. */
  async function oldSite() {
    old.exists = true;
    old.raw = new DatabaseSync(":memory:");
    const { openDatabaseAsync } = (await import("expo-sqlite")) as any;
    const db = await openDatabaseAsync();
    const r = await repo();
    await r.migrate(db);
    const set = (id: string, done: boolean) => ({ id, type: "normal" as const, weightKg: 62.5, reps: 8, seconds: null, done, goal: { weightKg: 60, reps: 8, seconds: null } });
    const workout = (id: string, endedAt: string | null) => ({ id, name: `W ${id}`, routineId: "r2", startedAt: "2026-12-26T10:00:00.000Z", endedAt, notes: "good", goalSets: 1, exercises: [{ id: `${id}e`, exerciseId: "back_squat", restSeconds: 60, notes: "", sets: [set(`${id}s`, endedAt !== null)] }] });
    for (const w of [workout("w2", "2026-12-26T11:00:00.000Z"), workout("w1", "2026-12-26T11:00:00.000Z"), workout("now", null)]) await r.saveWorkout(db, w);
    await r.saveRoutine(db, routine("r2", "Second"), 1);
    await r.saveRoutine(db, routine("r1", "First"), 0);
    await r.savePost(db, { id: "p", workoutId: "w1", caption: "Hi", photos: ["data:x"], createdAt: "2026-12-26T12:00:00.000Z" });
    await r.saveProfile(db, { name: "Asha", weeklyGoal: 5, unit: "lb", defaultRestSeconds: 60 });
    await r.saveQueue(db, [{ kind: "workout", id: "w1" }, { kind: "profile" }]);
    for (const [k, v] of [["samples_added", "1"], ["samples_rest_30", "1"], ["account_email", "asha@example.com"], ["injuries", '["knee"]'], ["theme", "light"]] as const) await r.saveState(db, k, v);
    const before = (await r.loadAll(db)) as Loaded;
    old.opened = 0;
    return before;
  }

  it("brings everything over once, also what was never uploaded", async () => {
    const before = await oldSite();
    const a = await openTab();
    expect(a.get()).toMatchObject({ profile: before.profile, active: before.active, posts: before.posts, accountEmail: "asha@example.com", injuries: ["knee"], theme: "light" });
    expect(names(a.get().routines)).toEqual(["First", "Second"]);
    expect(names(a.get().workouts).sort()).toEqual(["W w1", "W w2"]);
    expect(a.get().syncQueue).toEqual(before.syncQueue);

    a.get().deleteWorkout("w2");
    await settle();
    const b = await openTab();
    expect(names(b.get().workouts)).toEqual(["W w1"]); // Not moved again.
    expect(old.opened).toBe(1);
    expect(old.removed).toBe(0); // The spare stays.
  });

  it("doesn't start empty while the old site is open in another tab", async () => {
    await oldSite();
    old.locked = true;
    await expect(openTab()).rejects.toThrow("Close its other tabs");
    old.locked = false;
    expect((await openTab()).get().workouts).toHaveLength(2);
  });

  it("starts over if it was stopped halfway or the copy isn't right", async () => {
    await oldSite();
    vi.resetModules();
    const { openIdb } = await import("../src/db/idb");
    const { moveFromSqlite } = await import("../src/db/open.web");
    const storage = await openIdb();
    open.push(storage);
    const { openDatabaseAsync } = (await import("expo-sqlite")) as any;
    const read = async () => (await repo()).loadAll(await openDatabaseAsync());
    const broken = { ...storage, loadAll: async () => ({ ...(await storage.loadAll()), workouts: [] }) };
    await expect(moveFromSqlite(broken, read)).rejects.toThrow("Nothing is lost");
    expect(await storage.getMeta("moved")).toBeUndefined();
    expect((await openTab()).get().workouts).toHaveLength(2);
  });

  it("deletes the spare when the person changes", async () => {
    await oldSite();
    const a = await openTab();
    await a.replaceAll({ ...a.INITIAL });
    expect(old.removed).toBe(1);
    expect((await openTab()).get().workouts).toEqual([]);
  });
});

describe("two tabs", () => {
  it("shows in one what was done in the other, and both can log sets", async () => {
    const a = await openTab();
    const b = await openTab();
    doSet(a, 60);
    await saved();
    await vi.waitFor(() => expect(b.get().active?.exercises[0]?.sets[0]).toMatchObject({ weightKg: 60, done: true }));
    doSet(b, 70);
    await saved();
    await vi.waitFor(() => expect(a.get().active!.exercises[0]!.sets.map((s) => s.weightKg)).toEqual([60, 70]));
    a.get().finishWorkout();
    await vi.waitFor(() => expect(b.get().workouts).toHaveLength(1));
    expect(b.get().active).toBeNull();
  });

  it("keeps what didn't change as it is, so screens don't redraw", async () => {
    const a = await openTab();
    const b = await openTab();
    const { routines, profile } = b.get();
    a.get().toggleInjury("knee");
    await vi.waitFor(() => expect(b.get().injuries).toEqual(["knee"]));
    expect(b.get().routines).toBe(routines);
    expect(b.get().profile).toBe(profile);
  });

  it("keeps what's being typed here while the other tab saves", async () => {
    const a = await openTab();
    const b = await openTab();
    doSet(b, 80); // Not saved yet: it waits 300 ms.
    a.get().addRoutines([routine("r9", "New")]);
    await vi.waitFor(() => expect(names(b.get().routines)).toContain("New"));
    expect(b.get().active!.exercises[0]!.sets[0]!.weightKg).toBe(80);
    await vi.waitFor(() => expect(a.get().active?.exercises[0]?.sets[0]?.weightKg).toBe(80));
  });

  it("doesn't open a finished workout again with a set typed just before", async () => {
    const a = await openTab();
    const b = await openTab();
    doSet(a);
    await saved();
    await vi.waitFor(() => expect(b.get().active).not.toBeNull());
    doSet(b, 70); // Waits 300 ms before it's saved.
    a.get().finishWorkout();
    await saved();
    await vi.waitFor(() => expect([a.get().workouts.length, b.get().workouts.length]).toEqual([1, 1]));
    expect([a.get().active, b.get().active]).toEqual([null, null]);
    expect((await openTab()).get().active).toBeNull();
  });

  it("loses nothing when both save at the same moment", async () => {
    const a = await openTab();
    const b = await openTab();
    for (let i = 0; i < 20; i++) {
      a.get().addRoutines([routine(`a${i}`, `A${i}`)]);
      b.get().addRoutines([routine(`b${i}`, `B${i}`)]);
      if (i % 5 === 0) await settle();
    }
    await vi.waitFor(() => {
      for (const tab of [a, b]) {
        expect(tab.get().routines).toHaveLength(43);
        expect(tab.get().syncQueue).toHaveLength(43);
      }
    });
  });
});

describe("two tabs and Supabase", () => {
  const named = (tab: Tab) => tab.set((s) => ({ profile: { ...s.profile, name: "Asha" }, accountEmail: "asha@example.com" }));

  it("sends each change once", async () => {
    const a = await openTab();
    const b = await openTab();
    named(a);
    await vi.waitFor(() => expect(b.get().profile.name).toBe("Asha"));
    await Promise.all([a.flush(), b.flush()]);
    expect(cloud.sent.sort()).toEqual(["Legs", "Pull 1", "Push 1"]);
    await vi.waitFor(() => expect([a.get().syncQueue, b.get().syncQueue]).toEqual([[], []]));
  });

  it("sends a change again if the other tab made it while this one was sending", async () => {
    const a = await openTab();
    const b = await openTab();
    named(a);
    await a.flush();
    await vi.waitFor(() => expect(b.get().syncQueue).toEqual([]));
    a.get().addRoutines([routine("r1", "Old name")]);
    await settle();
    let release = () => {};
    cloud.hold = new Promise((r) => (release = r));
    const sending = a.flush();
    await settle();
    b.get().addRoutines([routine("r1", "New name")]);
    release();
    await sending;
    await settle();
    await b.flush();
    expect(cloud.sent.at(-1)).toBe("New name");
    await vi.waitFor(() => expect([a.get().syncQueue, b.get().syncQueue]).toEqual([[], []]));
    expect(a.get().routines.find((r) => r.id === "r1")!.name).toBe("New name");
  });

  it("keeps a workout finished here while the other tab is downloading", async () => {
    const a = await openTab();
    const b = await openTab();
    named(a);
    await a.flush();
    cloud.profile = true;
    cloud.workouts = [];
    // The other tab has just asked Supabase for its list, which doesn't have the workout.
    cloud.listed = async () => {
      cloud.listed = null;
      doSet(a);
      a.get().finishWorkout();
    };
    await b.sync();
    await settle();
    expect(a.get().workouts).toHaveLength(1);
    expect(b.get().workouts).toHaveLength(1);
    expect(b.get().syncQueue).toContainEqual({ kind: "workout", id: a.get().workouts[0]!.id });
  });

  it("doesn't send the last person's changes with the next person's login", async () => {
    const a = await openTab();
    const b = await openTab();
    named(a);
    await a.flush();
    await vi.waitFor(() => expect(b.get().syncQueue).toEqual([]));
    cloud.sent = [];
    const switching = a.withSyncPaused(async () => {
      b.get().addRoutines([routine("old", "Last person's")]);
      void b.flush(); // Never comes back: its page loads again.
      await settle();
      expect(cloud.sent).toEqual([]); // The other tab waits.
      await a.replaceAll({ ...a.INITIAL, profile: { ...a.INITIAL.profile, name: "Ravi" } });
    });
    await switching;
    await settle();
    expect(cloud.sent).toEqual([]);
    expect(reloaded).toHaveBeenCalled(); // The other tab starts again as Ravi.
    b.get().addRoutines([routine("late", "Saved too late")]);
    b.get().updateProfile({ name: "Asha" });
    await settle();
    expect((await openTab()).get()).toMatchObject({ profile: { name: "Ravi" }, routines: [] });
  });
});
