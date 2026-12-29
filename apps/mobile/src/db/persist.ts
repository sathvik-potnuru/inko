/**
 * Connects the store to the database: SQLite in the installed app, IndexedDB on the
 * website (storage.ts). On start, `boot()` loads the database into the
 * store. After that, every change to the store is written back in the
 * background, one write at a time, in the order it happened.
 *
 * The store never waits for the database, so the screen stays instant.
 *
 * On the website, `refresh()` brings in what other tabs saved.
 */
import { AppState } from "react-native";
import { clean } from "../lib/dayLog";
import { isDemo } from "../lib/demoMode";
import { parseCustomExercises } from "../lib/exercises";
import { parseInjuries } from "../lib/injuries";
import { parseLettering } from "../lib/lettering";
import { sweepPhotos } from "../lib/photos";
import { parsePlan } from "../lib/plan";
import { parseGreeter } from "../lib/greeter";
import { parseRecap } from "../lib/recap";
import { parseReminders } from "../lib/reminders";
import { isLang } from "../lib/signInText";
import { sampleRoutines, samplesWithShortRest } from "../lib/sampleRoutines";
import { newId } from "../lib/id";
import { alone, setFreshen, startAgain } from "../lib/tabs";
import { parseLooks } from "../lib/themes";
import type { DayLog, Post, Routine, Workout } from "../lib/types";
import { INITIAL, useStore, type Store, type StoreData } from "../store";
import { openStorage } from "./open";
import type { Loaded } from "./repo";
import type { AppStorage, Saves } from "./storage";

let chain: Promise<void> = Promise.resolve();

/** Set while `replaceAll` swaps the store, so the change is saved in one step and not piece by piece. */
let replacing = false;

/** Runs database writes one after another, so two never overlap. */
function write(db: AppStorage, task: (db: AppStorage) => Promise<void>) {
  chain = chain.then(() => task(db)).catch((e) => console.warn("Couldn't save to the phone's database", e));
}

type Task = (db: Saves) => Promise<void>;

/** Writes what changed between two lists, matched by id. Unchanged items are the same object, so they're skipped. */
function diff<T extends { id: string }>(
  add: (task: Task) => void,
  next: T[],
  prev: T[],
  save: (db: Saves, item: T, index: number) => Promise<void>,
  remove: (db: Saves, id: string) => Promise<void>,
) {
  const before = new Map(prev.map((x) => [x.id, x]));
  const after = new Set(next.map((x) => x.id));
  next.forEach((item, i) => {
    if (before.get(item.id) !== item) add((d) => save(d, item, i));
  });
  for (const old of prev) if (!after.has(old.id)) add((d) => remove(d, old.id));
}

/** Deletes photos no post uses. Their posts are already gone from the database, so a failure only wastes space. */
function removeOldPhotos() {
  try {
    sweepPhotos(useStore.getState().posts.flatMap((p) => p.photos));
  } catch (e) {
    console.warn("Couldn't delete old photos", e);
  }
}

/** How long typing in a workout waits before it's saved. Short, so little is lost if the app closes. */
const ACTIVE_SAVE_DELAY_MS = 300;

/** The workout in progress, if it still has to be saved. */
let pendingActive: Workout | null = null;
let saveActiveNow = () => {};

function persistChanges(db: AppStorage): () => void {
  let activeTimer: ReturnType<typeof setTimeout> | null = null;

  saveActiveNow = () => {
    if (activeTimer) clearTimeout(activeTimer);
    activeTimer = null;
    const w = pendingActive;
    pendingActive = null;
    if (w) write(db, (d) => d.saveWorkout(w));
  };

  const unsubscribe = useStore.subscribe((s: Store, prev: Store) => {
    // The demo's data must never reach the phone's database, where the person's own is.
    if (replacing || isDemo()) {
      if (activeTimer) clearTimeout(activeTimer);
      activeTimer = null;
      pendingActive = null;
      return;
    }
    const tasks: Task[] = [];
    const add = (task: Task) => void tasks.push(task);
    if (s.profile !== prev.profile) add((d) => d.saveProfile(s.profile));
    if (s.routines !== prev.routines) diff<Routine>(add, s.routines, prev.routines, (d, r, i) => d.saveRoutine(r, i), (d, id) => d.deleteRoutine(id));
    if (s.workouts !== prev.workouts) diff<Workout>(add, s.workouts, prev.workouts, (d, w) => d.saveWorkout(w), (d, id) => d.deleteWorkout(id));

    if (s.posts !== prev.posts) {
      diff<Post>(add, s.posts, prev.posts, (d, p) => d.savePost(p), (d, id) => d.deletePost(id));
      if (s.posts.length < prev.posts.length) add(async () => removeOldPhotos());
    }

    if (s.days !== prev.days) diff<DayLog>(add, s.days, prev.days, (d, x) => d.saveDay(x), (d, id) => d.deleteDay(id));
    if (s.proteinGoal !== prev.proteinGoal) add((d) => d.saveState("protein_goal", s.proteinGoal === null ? null : String(s.proteinGoal)));

    if (s.active !== prev.active) {
      if (s.active) {
        // The workout in progress changes on every tap, so wait for a pause before saving it.
        pendingActive = s.active;
        if (activeTimer) clearTimeout(activeTimer);
        activeTimer = setTimeout(saveActiveNow, ACTIVE_SAVE_DELAY_MS);
      } else {
        if (activeTimer) clearTimeout(activeTimer);
        activeTimer = null;
        pendingActive = null;
        // Finished workouts were saved above with the list. A discarded one is removed.
        const gone = prev.active;
        if (gone && !s.workouts.some((w) => w.id === gone.id)) add((d) => d.deleteWorkout(gone.id));
      }
    }

    if (s.syncQueue !== prev.syncQueue) add((d) => d.saveQueue(s.syncQueue, prev.syncQueue));
    // After the things themselves: if the app closes in between, they are only downloaded again.
    if (s.cloudSeen !== prev.cloudSeen) add((d) => d.saveState("cloud_seen", JSON.stringify(s.cloudSeen)));
    if (s.accountEmail !== prev.accountEmail) add((d) => d.saveState("account_email", s.accountEmail));
    if (s.injuries !== prev.injuries) add((d) => d.saveState("injuries", JSON.stringify(s.injuries)));
    if (s.customExercises !== prev.customExercises) add((d) => d.saveState("custom_exercises", JSON.stringify(s.customExercises)));
    if (s.plan !== prev.plan) add((d) => d.saveState("plan", s.plan ? JSON.stringify(s.plan) : null));
    if (s.planDraft !== prev.planDraft) add((d) => d.saveState("plan_draft", s.planDraft ? JSON.stringify(s.planDraft) : null));
    if (s.theme !== prev.theme) add((d) => d.saveState("theme", s.theme));
    if (s.looks !== prev.looks) add((d) => d.saveState("looks", JSON.stringify(s.looks)));
    if (s.lettering !== prev.lettering) add((d) => d.saveState("lettering", JSON.stringify(s.lettering)));
    if (s.language !== prev.language) add((d) => d.saveState("language", s.language));
    if (s.handsFree !== prev.handsFree) add((d) => d.saveState("hands_free", s.handsFree ? "1" : null));
    if (s.speakReplies !== prev.speakReplies) add((d) => d.saveState("speak_replies", s.speakReplies ? "on" : "off"));
    if (s.voice !== prev.voice) add((d) => d.saveState("voice", s.voice));
    if (s.doubleCheck !== prev.doubleCheck) add((d) => d.saveState("double_check", s.doubleCheck ? "on" : "off"));
    if (s.reminders !== prev.reminders) add((d) => d.saveState("reminders", JSON.stringify(s.reminders)));
    if (s.greeter !== prev.greeter) add((d) => d.saveState("greeter", JSON.stringify(s.greeter)));
    if (s.recap !== prev.recap) add((d) => d.saveState("recap", JSON.stringify(s.recap)));
    if (s.rest !== prev.rest) add((d) => d.saveState("rest", s.rest ? JSON.stringify(s.rest) : null));
    if (s.routineDraft !== prev.routineDraft) {
      add((d) => d.saveState("routine_draft", s.routineDraft ? JSON.stringify(s.routineDraft) : null));
    }

    if (tasks.length === 0) return;
    if (db.together) write(db, () => db.together!(tasks));
    else for (const task of tasks) write(db, task);
  });

  // Save the workout straight away when the app goes to the background.
  const appState = AppState.addEventListener("change", (state) => {
    if (state !== "active") saveActiveNow();
  });

  return () => {
    unsubscribe();
    appState.remove();
  };
}

let opened: AppStorage | null = null;
/** Whose data this is. Another tab that signs in or logs out changes it. */
let person: string | undefined;

/**
 * Swaps everything in the store for another person's data, when someone signs in
 * or logs out. The database changes in one step: if the app closes halfway, the
 * old data is still whole.
 *
 * @returns once it's saved on the phone
 * @throws if it couldn't be saved. The store then keeps the old data.
 */
export function replaceAll(data: StoreData): Promise<void> {
  const swap = replaceNow(data);
  swapping = swap.catch(() => {}).finally(() => (swapping = null));
  return swap;
}

/** Set during `replaceAll`. The database and the store hold different people for a moment then. */
let swapping: Promise<void> | null = null;

async function replaceNow(data: StoreData): Promise<void> {
  const db = opened;
  if (db) {
    const next = newId();
    const saved = chain.then(() => db.replaceAll(data, next));
    chain = saved.catch(() => {});
    await saved;
    person = next;
  }
  replacing = true;
  try {
    useStore.setState(data);
  } finally {
    replacing = false;
  }
  removeOldPhotos();
}

/** What the store holds for what the database had. Anything that can't be read becomes its default. */
function toStore(data: Loaded): StoreData {
  return {
    profile: data.profile ?? INITIAL.profile,
    routines: data.routines,
    workouts: data.workouts,
    active: data.active,
    posts: data.posts,
    days: data.days,
    proteinGoal: clean("proteinG", Number(data.state.protein_goal) || null),
    plan: parsePlan(data.state.plan),
    planDraft: parsePlan(data.state.plan_draft),
    syncQueue: data.syncQueue,
    cloudSeen: data.state.cloud_seen ? JSON.parse(data.state.cloud_seen) : {},
    accountEmail: data.state.account_email ?? null,
    injuries: parseInjuries(data.state.injuries),
    customExercises: parseCustomExercises(data.state.custom_exercises),
    theme: data.state.theme === "light" || data.state.theme === "dark" ? data.state.theme : "auto",
    looks: parseLooks(data.state.looks),
    lettering: parseLettering(data.state.lettering),
    language: isLang(data.state.language) ? data.state.language : null,
    handsFree: data.state.hands_free === "1",
    speakReplies: data.state.speak_replies !== "off",
    voice: data.state.voice === "female" ? "female" : "male",
    doubleCheck: data.state.double_check !== "off",
    reminders: parseReminders(data.state.reminders),
    recap: parseRecap(data.state.recap),
    greeter: parseGreeter(data.state.greeter),
    rest: data.state.rest ? JSON.parse(data.state.rest) : null,
    routineDraft: data.state.routine_draft ? JSON.parse(data.state.routine_draft) : null,
  };
}

/** Reads the database and puts it in the store. */
async function loadStore(db: AppStorage) {
  const data = await db.loadAll();
  useStore.setState(toStore(data));
  return data;
}

/** The new list, with the old object wherever nothing changed, so screens don't redraw. */
function keepList<T extends { id: string }>(old: T[], next: T[], same: (a: T, b: T) => boolean): T[] {
  const before = new Map(old.map((x) => [x.id, x]));
  const list = next.map((x) => {
    const was = before.get(x.id);
    return was && same(was, x) ? was : x;
  });
  return list.length === old.length && list.every((x, i) => x === old[i]) ? old : list;
}

/** Leaves out what's the same as in the store. */
function onlyChanged(now: StoreData, next: StoreData): Partial<StoreData> {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const lists: Partial<StoreData> = {
    workouts: keepList(now.workouts, next.workouts, same),
    routines: keepList(now.routines, next.routines, same),
    days: keepList(now.days, next.days, same),
    // Without comparing the photos, which are large. A changed post is a new one.
    posts: keepList(now.posts, next.posts, (a, b) => a.createdAt === b.createdAt && a.caption === b.caption),
    // Its entries are compared as objects in sync.ts, and the database keeps those (idb.ts).
    syncQueue: next.syncQueue,
  };
  const rest = Object.entries(next).filter(([key, value]) => !(key in lists) && !same(now[key as keyof StoreData], value));
  return { ...Object.fromEntries(rest), ...lists };
}

let refreshing: Promise<boolean> | null = null;

/**
 * Brings in what other tabs saved. Does nothing in the installed app, or if there's nothing new.
 *
 * @returns false if another tab signed in or logged out. The page then loads again.
 */
export function refresh(): Promise<boolean> {
  refreshing ??= readOtherTabs().finally(() => (refreshing = null));
  return refreshing;
}

async function readOtherTabs(): Promise<boolean> {
  const db = opened;
  if (!db?.tabs) return true;
  while (await db.tabs.changed()) {
    for (;;) {
      // This tab's own changes first, or reading would undo them.
      saveActiveNow();
      const saved = chain;
      await saved;
      const data = await db.loadAll();
      if (swapping) {
        await swapping;
        continue;
      }
      // Something changed here while reading, so that has to be saved before it's read.
      if (chain !== saved || pendingActive) continue;
      // Signed in or logged out in another tab. Much is remembered for the last person, so start clean.
      if (data.state.person !== person) {
        startAgain();
        return false;
      }
      replacing = true;
      try {
        useStore.setState((now) => onlyChanged(now, toStore(data)));
      } finally {
        replacing = false;
      }
      break;
    }
  }
  return true;
}

/**
 * Puts the phone's own data back after the demo. Call it while the demo is still
 * on, so this isn't seen as a change to save.
 */
export async function reload(): Promise<void> {
  if (!opened) throw new Error("The phone's database isn't open");
  await chain;
  await loadStore(opened);
}

let booted: Promise<void> | null = null;

/**
 * Opens the database, loads it into the store and starts saving changes. Safe to
 * call twice. The website's demo never calls it (lib/demo.ts).
 */
export function boot(): Promise<void> {
  // Two tabs that start together would both add the sample routines, so one waits.
  booted ??= alone("inko-open", async () => {
    const db = await openStorage();
    const data = await loadStore(db);
    persistChanges(db);
    opened = db;
    person = data.state.person;
    removeOldPhotos();

    // First start: add the sample routines once. Deleting them later keeps them deleted.
    if (!data.state.samples_added) {
      if (data.routines.length === 0) useStore.getState().addRoutines(sampleRoutines());
      write(db, (d) => d.saveState("samples_added", "1"));
    }
    // 26 Dec: the samples now rest 30 s between sets. Update untouched ones once.
    if (!data.state.samples_rest_30) {
      const updated = samplesWithShortRest(useStore.getState().routines);
      if (updated.length) useStore.getState().addRoutines(updated);
      write(db, (d) => d.saveState("samples_rest_30", "1"));
    }
    if (!data.profile) write(db, (d) => d.saveProfile(useStore.getState().profile));
    await chain;

    setFreshen(refresh);
    db.tabs?.listen(() => void refresh().catch((e) => console.warn("Couldn't read what another tab saved", e)));
    // A tab that was asleep may have missed the message.
    if (db.tabs) AppState.addEventListener("change", (state) => state === "active" && void refresh().catch(() => {}));
  });
  return booted;
}
