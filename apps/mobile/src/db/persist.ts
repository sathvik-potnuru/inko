/**
 * Connects the store to SQLite. On start, `boot()` loads the database into the
 * store. After that, every change to the store is written back in the
 * background, one write at a time, in the order it happened.
 *
 * The store never waits for the database, so the screen stays instant.
 */
import { openDatabaseAsync } from "expo-sqlite";
import { AppState } from "react-native";
import { clean } from "../lib/dayLog";
import { isDemo } from "../lib/demoMode";
import { parseCustomExercises } from "../lib/exercises";
import { parseInjuries } from "../lib/injuries";
import { sweepPhotos } from "../lib/photos";
import { parsePlan } from "../lib/plan";
import { isLang } from "../lib/signInText";
import { sampleRoutines, samplesWithShortRest } from "../lib/sampleRoutines";
import { parseLooks } from "../lib/themes";
import type { DayLog, Post, Routine, Workout } from "../lib/types";
import { INITIAL, useStore, type Store, type StoreData } from "../store";
import * as repo from "./repo";

let chain: Promise<void> = Promise.resolve();

/** Set while `replaceAll` swaps the store, so the change is saved in one step and not piece by piece. */
let replacing = false;

/** Runs database writes one after another, so two never overlap. */
function write(db: repo.Db, task: (db: repo.Db) => Promise<void>) {
  chain = chain.then(() => task(db)).catch((e) => console.warn("Couldn't save to the phone's database", e));
}

/** Writes what changed between two lists, matched by id. Unchanged items are the same object, so they're skipped. */
function diff<T extends { id: string }>(
  db: repo.Db,
  next: T[],
  prev: T[],
  save: (db: repo.Db, item: T, index: number) => Promise<void>,
  remove: (db: repo.Db, id: string) => Promise<void>,
) {
  const before = new Map(prev.map((x) => [x.id, x]));
  const after = new Set(next.map((x) => x.id));
  next.forEach((item, i) => {
    if (before.get(item.id) !== item) write(db, (d) => save(d, item, i));
  });
  for (const old of prev) if (!after.has(old.id)) write(db, (d) => remove(d, old.id));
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

function persistChanges(db: repo.Db): () => void {
  let activeTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingActive: Workout | null = null;

  const saveActiveNow = () => {
    if (activeTimer) clearTimeout(activeTimer);
    activeTimer = null;
    const w = pendingActive;
    pendingActive = null;
    if (w) write(db, (d) => repo.saveWorkout(d, w));
  };

  const unsubscribe = useStore.subscribe((s: Store, prev: Store) => {
    // The demo's data must never reach the phone's database, where the person's own is.
    if (replacing || isDemo()) {
      if (activeTimer) clearTimeout(activeTimer);
      activeTimer = null;
      pendingActive = null;
      return;
    }
    if (s.profile !== prev.profile) write(db, (d) => repo.saveProfile(d, s.profile));
    if (s.routines !== prev.routines) diff<Routine>(db, s.routines, prev.routines, repo.saveRoutine, repo.deleteRoutine);
    if (s.workouts !== prev.workouts) diff<Workout>(db, s.workouts, prev.workouts, (d, w) => repo.saveWorkout(d, w), repo.deleteWorkout);

    if (s.posts !== prev.posts) {
      diff<Post>(db, s.posts, prev.posts, (d, p) => repo.savePost(d, p), repo.deletePost);
      if (s.posts.length < prev.posts.length) write(db, async () => removeOldPhotos());
    }

    if (s.days !== prev.days) diff<DayLog>(db, s.days, prev.days, (d, x) => repo.saveDay(d, x), repo.deleteDay);
    if (s.proteinGoal !== prev.proteinGoal) write(db, (d) => repo.saveState(d, "protein_goal", s.proteinGoal === null ? null : String(s.proteinGoal)));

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
        if (gone && !s.workouts.some((w) => w.id === gone.id)) write(db, (d) => repo.deleteWorkout(d, gone.id));
      }
    }

    if (s.syncQueue !== prev.syncQueue) write(db, (d) => repo.saveQueue(d, s.syncQueue));
    // After the things themselves: if the app closes in between, they are only downloaded again.
    if (s.cloudSeen !== prev.cloudSeen) write(db, (d) => repo.saveState(d, "cloud_seen", JSON.stringify(s.cloudSeen)));
    if (s.accountEmail !== prev.accountEmail) write(db, (d) => repo.saveState(d, "account_email", s.accountEmail));
    if (s.injuries !== prev.injuries) write(db, (d) => repo.saveState(d, "injuries", JSON.stringify(s.injuries)));
    if (s.customExercises !== prev.customExercises) write(db, (d) => repo.saveState(d, "custom_exercises", JSON.stringify(s.customExercises)));
    if (s.plan !== prev.plan) write(db, (d) => repo.saveState(d, "plan", s.plan ? JSON.stringify(s.plan) : null));
    if (s.planDraft !== prev.planDraft) write(db, (d) => repo.saveState(d, "plan_draft", s.planDraft ? JSON.stringify(s.planDraft) : null));
    if (s.theme !== prev.theme) write(db, (d) => repo.saveState(d, "theme", s.theme));
    if (s.looks !== prev.looks) write(db, (d) => repo.saveState(d, "looks", JSON.stringify(s.looks)));
    if (s.language !== prev.language) write(db, (d) => repo.saveState(d, "language", s.language));
    if (s.handsFree !== prev.handsFree) write(db, (d) => repo.saveState(d, "hands_free", s.handsFree ? "1" : null));
    if (s.speakReplies !== prev.speakReplies) write(db, (d) => repo.saveState(d, "speak_replies", s.speakReplies ? "on" : "off"));
    if (s.voice !== prev.voice) write(db, (d) => repo.saveState(d, "voice", s.voice));
    if (s.doubleCheck !== prev.doubleCheck) write(db, (d) => repo.saveState(d, "double_check", s.doubleCheck ? "on" : "off"));
    if (s.rest !== prev.rest) write(db, (d) => repo.saveState(d, "rest", s.rest ? JSON.stringify(s.rest) : null));
    if (s.routineDraft !== prev.routineDraft) {
      write(db, (d) => repo.saveState(d, "routine_draft", s.routineDraft ? JSON.stringify(s.routineDraft) : null));
    }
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

let opened: repo.Db | null = null;

/**
 * Swaps everything in the store for another person's data, when someone signs in
 * or logs out. The database changes in one step: if the app closes halfway, the
 * old data is still whole.
 *
 * @returns once it's saved on the phone
 * @throws if it couldn't be saved. The store then keeps the old data.
 */
export async function replaceAll(data: StoreData): Promise<void> {
  const db = opened;
  if (db) {
    const saved = chain.then(() => repo.replaceAll(db, data));
    chain = saved.catch(() => {});
    await saved;
  }
  replacing = true;
  try {
    useStore.setState(data);
  } finally {
    replacing = false;
  }
  removeOldPhotos();
}

/** Reads the phone's database and puts it in the store. */
async function loadStore(db: repo.Db) {
  const data = await repo.loadAll(db);
  useStore.setState({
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
    language: isLang(data.state.language) ? data.state.language : null,
    handsFree: data.state.hands_free === "1",
    speakReplies: data.state.speak_replies !== "off",
    voice: data.state.voice === "female" ? "female" : "male",
    doubleCheck: data.state.double_check !== "off",
    rest: data.state.rest ? JSON.parse(data.state.rest) : null,
    routineDraft: data.state.routine_draft ? JSON.parse(data.state.routine_draft) : null,
  });
  return data;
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
  booted ??= (async () => {
    const db = await openDatabaseAsync("inko.db");
    await repo.migrate(db);
    const data = await loadStore(db);
    persistChanges(db);
    opened = db;
    removeOldPhotos();

    // First start: add the sample routines once. Deleting them later keeps them deleted.
    if (!data.state.samples_added) {
      if (data.routines.length === 0) useStore.getState().addRoutines(sampleRoutines());
      write(db, (d) => repo.saveState(d, "samples_added", "1"));
    }
    // 26 Dec: the samples now rest 30 s between sets. Update untouched ones once.
    if (!data.state.samples_rest_30) {
      const updated = samplesWithShortRest(useStore.getState().routines);
      if (updated.length) useStore.getState().addRoutines(updated);
      write(db, (d) => repo.saveState(d, "samples_rest_30", "1"));
    }
    if (!data.profile) write(db, (d) => repo.saveProfile(d, useStore.getState().profile));
  })();
  return booted;
}
