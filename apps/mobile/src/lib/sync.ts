/**
 * Copies changes from the phone to Supabase in the background, then brings in what
 * the person's other devices changed (pull.ts).
 *
 * The store keeps a queue of things that changed. Sending reads the latest
 * version from the store, so ten edits to one routine send it once. If a thing
 * is gone from the store, it was deleted, so it's deleted in Supabase too.
 * When a send fails, it stays in the queue for the next attempt. If Supabase
 * refuses one thing, the others are still sent.
 */
import { AppState } from "react-native";
import { useStore } from "../store";
import { dayColumns, noTableYet } from "./dayLog";
import { isDemo } from "./demoMode";
import { joinExercises, parseCustomExercises } from "./exercises";
import { pull } from "./pull";
import { deleteAllPhotos, deletePost, PostRefused, savePost } from "./posts";
import { ensureLogin, SignedOut, supabase } from "./supabase";
import { alone } from "./tabs";
import type { Routine, SyncOp, Workout } from "./types";

export type SyncStatus =
  | { state: "off" }
  | { state: "syncing" }
  | { state: "synced" }
  | { state: "waiting"; error: string }
  /** The account needs its password again. Nothing is lost: changes stay in the queue. */
  | { state: "signed_out" };

let status: SyncStatus = supabase ? { state: "synced" } : { state: "off" };
const listeners = new Set<(s: SyncStatus) => void>();

function setStatus(next: SyncStatus) {
  status = next;
  listeners.forEach((l) => l(status));
}

export function getSyncStatus(): SyncStatus {
  return status;
}

export function onSyncStatus(listener: (s: SyncStatus) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function workoutPayload(w: Workout) {
  return {
    id: w.id,
    routine_id: w.routineId,
    name: w.name,
    notes: w.notes,
    started_at: w.startedAt,
    ended_at: w.endedAt,
    goal_sets: w.goalSets ?? null,
    exercises: w.exercises.map((e) => ({
      id: e.id,
      exercise_id: e.exerciseId,
      rest_seconds: e.restSeconds,
      notes: e.notes,
      sets: e.sets.map((s) => ({
        id: s.id,
        type: s.type,
        weight_kg: s.weightKg,
        reps: s.reps,
        seconds: s.seconds,
        done: s.done,
        goal_weight_kg: s.goal?.weightKg ?? null,
        goal_reps: s.goal?.reps ?? null,
        goal_seconds: s.goal?.seconds ?? null,
      })),
    })),
  };
}

function routinePayload(r: Routine) {
  return {
    id: r.id,
    name: r.name,
    notes: r.notes,
    created_at: r.createdAt,
    exercises: r.exercises.map((e) => ({
      id: e.id,
      exercise_id: e.exerciseId,
      rest_seconds: e.restSeconds,
      notes: e.notes,
      sets: e.sets.map((s) => ({ type: s.type, weight_kg: s.weightKg, reps: s.reps, seconds: s.seconds })),
    })),
  };
}

/** Supabase answered, but refused this one thing. */
class Refused extends Error {}

async function send(op: SyncOp, userId: string): Promise<void> {
  const db = supabase!;
  const state = useStore.getState();
  const check = ({ error }: { error: { message: string; code?: string } | null }) => {
    if (!error) return;
    // Postgres gives codes starting with 22 or 23 for data it won't accept, such
    // as a number that is too high. Only this thing is affected.
    throw /^2[23]/.test(error.code ?? "") ? new Refused(error.message) : new Error(error.message);
  };

  if (op.kind === "profile") {
    // The profile is sent whole. Another device may have added an exercise this one
    // hasn't seen, so join them first or it would be erased.
    const saved = await db.from("profiles").select("custom_exercises").eq("id", userId).maybeSingle();
    check(saved);
    const inAccount = parseCustomExercises((saved.data as { custom_exercises?: unknown } | null)?.custom_exercises);
    if (inAccount.length) useStore.setState((s) => ({ customExercises: joinExercises(s.customExercises, inAccount) }));
    const { profile: p, customExercises } = useStore.getState();
    check(
      await db.from("profiles").upsert({
        id: userId,
        display_name: p.name,
        weekly_goal: p.weeklyGoal,
        unit: p.unit,
        default_rest_seconds: p.defaultRestSeconds,
        custom_exercises: customExercises,
        updated_at: new Date().toISOString(),
      }),
    );
  } else if (op.kind === "workout") {
    const w = state.workouts.find((x) => x.id === op.id);
    check(w ? await db.rpc("save_workout", { p: workoutPayload(w) }) : await db.from("workouts").delete().eq("id", op.id));
  } else if (op.kind === "day") {
    const day = state.days.find((d) => d.id === op.id);
    const result =
      day
        ? await db.from("day_logs").upsert({ user_id: userId, day: day.id, ...dayColumns(day), updated_at: new Date().toISOString() })
        : await db.from("day_logs").delete().eq("user_id", userId).eq("day", op.id);
    // It waits in the queue, and everything else is still sent.
    if (noTableYet(result.error)) throw new Refused("Body and food aren't set up online yet.");
    check(result);
  } else if (op.kind === "post") {
    const post = state.posts.find((p) => p.workoutId === op.id);
    try {
      await (post ? savePost(db, userId, post) : deletePost(db, userId, op.id));
    } catch (e) {
      throw e instanceof PostRefused ? new Refused(e.message) : e;
    }
  } else {
    const r = state.routines.find((x) => x.id === op.id);
    check(r ? await db.rpc("save_routine", { p: routinePayload(r) }) : await db.from("routines").delete().eq("id", op.id));
  }
}

/** Looks if this phone's account has to sign in again. A guest never has to. */
export async function checkLogin(): Promise<void> {
  if (!supabase || isDemo() || !useStore.getState().accountEmail) return;
  try {
    await ensureLogin();
  } catch (e) {
    // Without internet we can't tell, so the last status stays.
    if (e instanceof SignedOut) setStatus({ state: "signed_out" });
  }
}

/** On the website only one tab at a time sends, downloads or changes whose data this is. */
const LOCK = "inko-sync";

let running: Promise<void> | null = null;
/** Set while changes are being downloaded. Sending and downloading never overlap. */
let pulling: Promise<void> | null = null;
let paused = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

/** Sends everything in the queue, oldest first. Safe to call often: a second call waits for the first. */
export async function flush(): Promise<void> {
  // A thing in the queue that the store doesn't have is deleted online, so the demo must never send.
  if (!supabase || paused || isDemo()) return;
  while (pulling) await pulling;
  if (paused || isDemo()) return;
  running ??= alone(LOCK, sendQueue).finally(() => (running = null));
  await running;
  // Changes made while sending wait for the next round.
  if (status.state === "synced" && useStore.getState().syncQueue.length > 0 && someoneIsHere()) void flush();
}

/**
 * Sends this device's changes, then downloads what other devices changed. Sending
 * goes first, so what was just done here is never replaced by an older copy.
 *
 * Only for accounts: a guest has one device. If it fails, nothing changes here and
 * the next round tries again.
 */
export async function sync(): Promise<void> {
  await flush();
  // Whoever is already downloading is doing it for us too.
  if (pulling) return pulling;
  while (running) await running;
  if (!supabase || paused || isDemo() || pulling || !someoneIsHere() || !useStore.getState().accountEmail) return;
  const db = supabase;
  pulling = alone(LOCK, () => getChanges(db)).finally(() => (pulling = null));
  await pulling;
}

async function getChanges(db: NonNullable<typeof supabase>): Promise<void> {
  try {
    // Without a login, Supabase answers with no rows instead of an error, which would look like everything was deleted.
    if (await ensureLogin()) await pull(db);
  } catch (e) {
    if (e instanceof SignedOut) setStatus({ state: "signed_out" });
    else console.warn("Couldn't get changes from other devices", e);
  }
}

/**
 * True once the welcome screen is done. Before that, the queue holds only the
 * sample routines. Sending them would make a guest for someone who may be about
 * to sign in to their account.
 */
const someoneIsHere = () => useStore.getState().profile.name !== "";

async function sendQueue(): Promise<void> {
  if (!someoneIsHere()) return;
  if (useStore.getState().syncQueue.length === 0) return setStatus({ state: "synced" });
  setStatus({ state: "syncing" });
  try {
    const login = await ensureLogin();
    if (!login) return;
    let refused: Refused | null = null;
    for (const op of [...useStore.getState().syncQueue]) {
      // Changed since this round began, so the next round sends it.
      if (!useStore.getState().syncQueue.includes(op)) continue;
      try {
        await send(op, login.userId);
        useStore.getState().markSynced(op);
      } catch (e) {
        if (!(e instanceof Refused)) throw e;
        refused = e;
      }
    }
    if (refused) throw refused;
    setStatus({ state: "synced" });
  } catch (e) {
    // Trying again by itself won't help until the person types their password.
    if (e instanceof SignedOut) return setStatus({ state: "signed_out" });
    setStatus({ state: "waiting", error: e instanceof Error ? e.message : String(e) });
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = setTimeout(() => void flush(), 30_000);
  }
}

/**
 * Sends everything now, for example before logging out.
 *
 * @returns false if something couldn't be sent
 */
export async function uploadAll(): Promise<boolean> {
  if (!supabase) return false;
  // The first round may have started before the last change, so look again after it.
  for (let round = 0; round < 3 && useStore.getState().syncQueue.length > 0; round++) await flush();
  return useStore.getState().syncQueue.length === 0;
}

/**
 * Runs a change of person with syncing stopped. Otherwise one person's queue
 * could be sent with the next person's login.
 */
export async function withSyncPaused<T>(task: () => Promise<T>): Promise<T> {
  paused = true;
  try {
    await running;
    await pulling;
    return await alone(LOCK, task);
  } finally {
    paused = false;
    void sync();
  }
}

/**
 * Deletes the signed-in person from Supabase: their email and login, their
 * workouts, routines, profile, posts and photos, and their place in spaces. Guests too.
 *
 * @throws if Supabase can't be reached or refuses. Nothing is deleted then.
 */
export async function deleteCloudAccount(userId: string): Promise<void> {
  // Photos are files, which the database can't delete, and nobody could once the person is gone.
  await deleteAllPhotos(supabase!, userId);
  const { error } = await supabase!.rpc("delete_my_account");
  if (error) throw new Error(error.message);
}

/** How often to look for changes while the app is open. Each look is four small requests. */
const SYNC_EVERY_MS = 60_000;

/** Starts background syncing: now, when the app is opened again, when the internet comes back, and every minute. Returns a function that stops it. */
export function startSync(): () => void {
  if (!supabase) return () => {};
  void sync();
  let debounce: ReturnType<typeof setTimeout> | null = null;
  const unsubscribe = useStore.subscribe((s, prev) => {
    if (s.syncQueue === prev.syncQueue || s.syncQueue.length === 0) return;
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => void flush(), 1500);
  });
  const appState = AppState.addEventListener("change", (s) => {
    if (s === "active") void sync();
  });
  // A hidden tab or a phone in a pocket doesn't need it.
  const timer = setInterval(() => {
    if (AppState.currentState === "active") void sync();
  }, SYNC_EVERY_MS);
  // Browsers say when the internet is back. On a phone, the retry and the timer do it.
  const backOnline = () => void sync();
  const browser = typeof window !== "undefined" && typeof window.addEventListener === "function" ? window : null;
  browser?.addEventListener("online", backOnline);
  return () => {
    clearInterval(timer);
    browser?.removeEventListener("online", backOnline);
    unsubscribe();
    appState.remove();
    if (debounce) clearTimeout(debounce);
  };
}
