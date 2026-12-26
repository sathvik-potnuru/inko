/**
 * Copies changes from the phone to Supabase in the background.
 *
 * The store keeps a queue of things that changed. Sending reads the latest
 * version from the store, so ten edits to one routine send it once. If a thing
 * is gone from the store, it was deleted, so it's deleted in Supabase too.
 * When a send fails, it stays in the queue for the next attempt. If Supabase
 * refuses one thing, the others are still sent.
 */
import { AppState } from "react-native";
import { useStore } from "../store";
import { ensureGuest, supabase } from "./supabase";
import type { Routine, SyncOp, Workout } from "./types";

export type SyncStatus =
  | { state: "off" }
  | { state: "syncing" }
  | { state: "synced" }
  | { state: "waiting"; error: string };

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
    const p = state.profile;
    check(
      await db.from("profiles").upsert({
        id: userId,
        display_name: p.name,
        weekly_goal: p.weeklyGoal,
        unit: p.unit,
        default_rest_seconds: p.defaultRestSeconds,
        updated_at: new Date().toISOString(),
      }),
    );
  } else if (op.kind === "workout") {
    const w = state.workouts.find((x) => x.id === op.id);
    check(w ? await db.rpc("save_workout", { p: workoutPayload(w) }) : await db.from("workouts").delete().eq("id", op.id));
  } else {
    const r = state.routines.find((x) => x.id === op.id);
    check(r ? await db.rpc("save_routine", { p: routinePayload(r) }) : await db.from("routines").delete().eq("id", op.id));
  }
}

let running = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

/** Sends everything in the queue, oldest first. Safe to call often. */
export async function flush(): Promise<void> {
  if (!supabase || running) return;
  if (useStore.getState().syncQueue.length === 0) return setStatus({ state: "synced" });
  running = true;
  setStatus({ state: "syncing" });
  try {
    const userId = await ensureGuest();
    if (!userId) throw new Error("Couldn't sign in as a guest");
    let refused: Refused | null = null;
    for (const op of [...useStore.getState().syncQueue]) {
      // Changed since this round began, so the next round sends it.
      if (!useStore.getState().syncQueue.includes(op)) continue;
      try {
        await send(op, userId);
        useStore.getState().markSynced(op);
      } catch (e) {
        if (!(e instanceof Refused)) throw e;
        refused = e;
      }
    }
    if (refused) throw refused;
    setStatus({ state: "synced" });
  } catch (e) {
    setStatus({ state: "waiting", error: e instanceof Error ? e.message : String(e) });
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = setTimeout(() => void flush(), 30_000);
  } finally {
    running = false;
  }
  // Changes made while sending wait for the next round.
  if (status.state === "synced" && useStore.getState().syncQueue.length > 0) void flush();
}

/** Starts background syncing. Returns a function that stops it. */
export function startSync(): () => void {
  if (!supabase) return () => {};
  void flush();
  let debounce: ReturnType<typeof setTimeout> | null = null;
  const unsubscribe = useStore.subscribe((s, prev) => {
    if (s.syncQueue === prev.syncQueue || s.syncQueue.length === 0) return;
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => void flush(), 1500);
  });
  const appState = AppState.addEventListener("change", (s) => {
    if (s === "active") void flush();
  });
  return () => {
    unsubscribe();
    appState.remove();
    if (debounce) clearTimeout(debounce);
  };
}
