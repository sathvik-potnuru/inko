/**
 * The app's single store: what the screens read and change. src/db/persist.ts
 * loads it from the phone's SQLite database at start and writes every change
 * back. Each change to a workout, routine or profile also goes into
 * `syncQueue`, which src/lib/sync.ts sends to Supabase in the background.
 */
import type { Voice } from "@inko/shared";
import { create } from "zustand";
import { exerciseKind } from "./lib/exercises";
import { newId } from "./lib/id";
import { previousSets } from "./lib/stats";
import type { PlannedSet, Profile, Routine, SetType, SyncOp, Workout, WorkoutExercise, WorkoutSet } from "./lib/types";
import type { ThemeChoice } from "./theme";

export interface RestTimer {
  /** When the rest ends, in ms since 1970. */
  endsAt: number;
  totalSeconds: number;
}

interface Data {
  profile: Profile;
  routines: Routine[];
  /** Finished workouts, newest first. */
  workouts: Workout[];
  /** The workout in progress, if any. */
  active: Workout | null;
  rest: RestTimer | null;
  /** The routine being edited. Kept here so the exercise picker can add to it. */
  routineDraft: Routine | null;
  syncQueue: SyncOp[];
  /** Light, dark or auto. Belongs to this phone, so it isn't synced. */
  theme: ThemeChoice;
  /**
   * The account this phone is signed in to, or null for a guest. Kept apart from
   * the login itself, so the app still knows whose data this is if the login ends.
   */
  accountEmail: string | null;
  /** Whether Inko says its voice replies aloud. Belongs to this phone, like the theme. */
  speakReplies: boolean;
  /** The voice Inko speaks with. */
  voice: Voice;
  /** Whether Inko asks again when it isn't sure what was said. Belongs to this phone. */
  doubleCheck: boolean;
}

/** Everything the store holds, for swapping it all at once (see db/persist.ts). */
export type StoreData = Data;

interface Actions {
  // Workouts
  startWorkout(routineId?: string): void;
  discardWorkout(): void;
  /** Keeps ticked sets only. Returns the saved workout's id, or null if nothing was ticked. */
  finishWorkout(): string | null;
  updateActive(patch: Partial<Pick<Workout, "name" | "notes">>): void;
  /** Used by voice, which works out the whole new workout itself. Ignored if another workout is going. */
  replaceActive(workout: Workout): void;
  addExercises(exerciseIds: string[]): void;
  removeExercise(workoutExerciseId: string): void;
  moveExercise(workoutExerciseId: string, by: -1 | 1): void;
  updateExercise(workoutExerciseId: string, patch: Partial<Pick<WorkoutExercise, "restSeconds" | "notes">>): void;
  addSet(workoutExerciseId: string): void;
  removeSet(workoutExerciseId: string, setId: string): void;
  updateSet(workoutExerciseId: string, setId: string, patch: Partial<Omit<WorkoutSet, "id">>): void;
  /** Ticks or unticks a set. Fills empty boxes from last time and starts the rest timer. Returns false if the set has nothing to save. */
  toggleSetDone(workoutExerciseId: string, setId: string): boolean;
  deleteWorkout(id: string): void;

  // Rest timer
  startRest(seconds: number): void;
  adjustRest(bySeconds: number): void;
  stopRest(): void;

  // Routines
  editRoutine(id: string | null): void;
  updateDraft(updater: (draft: Routine) => Routine): void;
  addExercisesToDraft(exerciseIds: string[]): void;
  saveDraft(): string | null;
  deleteRoutine(id: string): void;
  routineFromWorkout(workoutId: string): string | null;
  /** Adds routines, or replaces ones with the same id. */
  addRoutines(routines: Routine[]): void;

  // Profile and sync
  updateProfile(patch: Partial<Profile>): void;
  /** Removes an entry that was sent. Pass the entry itself, not a copy: a newer entry for the same thing stays. */
  markSynced(op: SyncOp): void;
  resetAll(): void;
}

export type Store = Data & Actions;

export const INITIAL: Data = {
  profile: { name: "", weeklyGoal: 4, unit: "kg", defaultRestSeconds: 90 },
  routines: [],
  workouts: [],
  active: null,
  rest: null,
  routineDraft: null,
  syncQueue: [],
  theme: "auto",
  accountEmail: null,
  speakReplies: true,
  voice: "male",
  doubleCheck: true,
};

const sameOp = (a: SyncOp, b: SyncOp) => a.kind === b.kind && (a.kind === "profile" || a.id === (b as { id: string }).id);

/**
 * Adds an op to the queue. Sync reads the latest data when it sends, so one entry
 * per thing is enough. The new entry replaces the old one instead of being
 * skipped: `markSynced` then sees that the thing changed again while it was being
 * sent, and keeps it.
 */
function queue(q: SyncOp[], op: SyncOp): SyncOp[] {
  return [...q.filter((o) => !sameOp(o, op)), op];
}

/** For a workout without a name, such as "Morning workout". */
function defaultName(startedAt: Date): string {
  const hour = startedAt.getHours();
  return hour < 12 ? "Morning workout" : hour < 17 ? "Afternoon workout" : "Evening workout";
}

function emptySet(type: SetType = "normal"): WorkoutSet {
  return { id: newId(), type, weightKg: null, reps: null, seconds: null, done: false };
}

function fromPlanned(p: PlannedSet): WorkoutSet {
  return { id: newId(), type: p.type, weightKg: p.weightKg, reps: p.reps, seconds: p.seconds, done: false };
}

function hasValue(s: WorkoutSet, exerciseId: string): boolean {
  const kind = exerciseKind(exerciseId);
  if (kind === "duration") return (s.seconds ?? 0) > 0;
  return (s.reps ?? 0) > 0;
}

export const useStore = create<Store>()((set, get) => {
  /** Changes the active workout's exercise list. Does nothing when no workout is going. */
  const editActive = (fn: (exercises: WorkoutExercise[]) => WorkoutExercise[]) =>
    set((s) => (s.active ? { active: { ...s.active, exercises: fn(s.active.exercises) } } : {}));

  const editExercise = (weId: string, fn: (e: WorkoutExercise) => WorkoutExercise) =>
    editActive((list) => list.map((e) => (e.id === weId ? fn(e) : e)));

  const newWorkoutExercise = (exerciseId: string): WorkoutExercise => ({
    id: newId(),
    exerciseId,
    restSeconds: get().profile.defaultRestSeconds,
    notes: "",
    sets: [emptySet()],
  });

  return {
    ...INITIAL,

    startWorkout(routineId) {
      if (get().active) return;
      const routine = routineId ? get().routines.find((r) => r.id === routineId) : undefined;
      set({
        rest: null,
        active: {
          id: newId(),
          name: routine?.name ?? defaultName(new Date()),
          routineId: routine?.id ?? null,
          startedAt: new Date().toISOString(),
          endedAt: null,
          notes: "",
          exercises: (routine?.exercises ?? []).map((re) => ({
            id: newId(),
            exerciseId: re.exerciseId,
            restSeconds: re.restSeconds,
            notes: re.notes,
            sets: re.sets.length ? re.sets.map(fromPlanned) : [emptySet()],
          })),
        },
      });
    },

    discardWorkout() {
      set({ active: null, rest: null });
    },

    finishWorkout() {
      const active = get().active;
      if (!active) return null;
      const exercises = active.exercises
        .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
        .filter((e) => e.sets.length > 0);
      if (exercises.length === 0) return null;
      // The name box can be cleared, but Supabase needs a name.
      const name = active.name.trim() || defaultName(new Date(active.startedAt));
      const workout: Workout = { ...active, name, exercises, endedAt: new Date().toISOString() };
      set((s) => ({
        active: null,
        rest: null,
        workouts: [workout, ...s.workouts],
        syncQueue: queue(s.syncQueue, { kind: "workout", id: workout.id }),
      }));
      return workout.id;
    },

    updateActive(patch) {
      set((s) => (s.active ? { active: { ...s.active, ...patch } } : {}));
    },

    replaceActive(workout) {
      set((s) => (s.active?.id === workout.id ? { active: workout } : {}));
    },

    addExercises(ids) {
      editActive((list) => [...list, ...ids.map(newWorkoutExercise)]);
    },

    removeExercise(weId) {
      editActive((list) => list.filter((e) => e.id !== weId));
    },

    moveExercise(weId, by) {
      editActive((list) => {
        const i = list.findIndex((e) => e.id === weId);
        const j = i + by;
        if (i < 0 || j < 0 || j >= list.length) return list;
        const next = [...list];
        [next[i], next[j]] = [next[j]!, next[i]!];
        return next;
      });
    },

    updateExercise(weId, patch) {
      editExercise(weId, (e) => ({ ...e, ...patch }));
    },

    addSet(weId) {
      editExercise(weId, (e) => {
        // A new set starts with the last set's numbers, like most gym apps.
        const last = e.sets[e.sets.length - 1];
        const next = emptySet(last?.type === "warmup" ? "normal" : (last?.type ?? "normal"));
        if (last) Object.assign(next, { weightKg: last.weightKg, reps: last.reps, seconds: last.seconds });
        return { ...e, sets: [...e.sets, next] };
      });
    },

    removeSet(weId, setId) {
      editExercise(weId, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) }));
    },

    updateSet(weId, setId, patch) {
      editExercise(weId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));
    },

    toggleSetDone(weId, setId) {
      const exercise = get().active?.exercises.find((e) => e.id === weId);
      const index = exercise?.sets.findIndex((s) => s.id === setId) ?? -1;
      if (!exercise || index < 0) return false;
      const current = exercise.sets[index]!;

      if (current.done) {
        get().updateSet(weId, setId, { done: false });
        return true;
      }

      // Empty boxes take last time's numbers, the way the grey hints suggest.
      const previous = previousSets(get().workouts, exercise.exerciseId)[index];
      const filled: WorkoutSet = {
        ...current,
        weightKg: current.weightKg ?? previous?.weightKg ?? null,
        reps: current.reps ?? previous?.reps ?? null,
        seconds: current.seconds ?? previous?.seconds ?? null,
      };
      if (!hasValue(filled, exercise.exerciseId)) return false;

      get().updateSet(weId, setId, { ...filled, done: true });
      if (exercise.restSeconds > 0) get().startRest(exercise.restSeconds);
      return true;
    },

    deleteWorkout(id) {
      set((s) => ({
        workouts: s.workouts.filter((w) => w.id !== id),
        syncQueue: queue(s.syncQueue, { kind: "workout", id }),
      }));
    },

    startRest(seconds) {
      set({ rest: { endsAt: Date.now() + seconds * 1000, totalSeconds: seconds } });
    },

    adjustRest(by) {
      const rest = get().rest;
      if (!rest) return;
      const endsAt = rest.endsAt + by * 1000;
      if (endsAt <= Date.now()) set({ rest: null });
      else set({ rest: { endsAt, totalSeconds: Math.max(1, rest.totalSeconds + by) } });
    },

    stopRest() {
      set({ rest: null });
    },

    editRoutine(id) {
      const existing = id ? get().routines.find((r) => r.id === id) : undefined;
      set({
        routineDraft: existing
          ? (JSON.parse(JSON.stringify(existing)) as Routine)
          : { id: newId(), name: "", notes: "", createdAt: new Date().toISOString(), exercises: [] },
      });
    },

    updateDraft(updater) {
      const draft = get().routineDraft;
      if (draft) set({ routineDraft: updater(draft) });
    },

    addExercisesToDraft(ids) {
      get().updateDraft((d) => ({
        ...d,
        exercises: [
          ...d.exercises,
          ...ids.map((exerciseId) => ({
            id: newId(),
            exerciseId,
            restSeconds: get().profile.defaultRestSeconds,
            notes: "",
            sets: [{ type: "normal" as const, weightKg: null, reps: null, seconds: null }],
          })),
        ],
      }));
    },

    saveDraft() {
      const draft = get().routineDraft;
      if (!draft || !draft.name.trim()) return null;
      const routine = { ...draft, name: draft.name.trim() };
      set((s) => ({
        routineDraft: null,
        routines: s.routines.some((r) => r.id === routine.id)
          ? s.routines.map((r) => (r.id === routine.id ? routine : r))
          : [...s.routines, routine],
        syncQueue: queue(s.syncQueue, { kind: "routine", id: routine.id }),
      }));
      return routine.id;
    },

    deleteRoutine(id) {
      set((s) => ({
        routines: s.routines.filter((r) => r.id !== id),
        syncQueue: queue(s.syncQueue, { kind: "routine", id }),
      }));
    },

    routineFromWorkout(workoutId) {
      const w = get().workouts.find((x) => x.id === workoutId);
      if (!w) return null;
      const routine: Routine = {
        id: newId(),
        name: w.name,
        notes: "",
        createdAt: new Date().toISOString(),
        exercises: w.exercises.map((e) => ({
          id: newId(),
          exerciseId: e.exerciseId,
          restSeconds: e.restSeconds,
          notes: e.notes,
          sets: e.sets.map(({ type, weightKg, reps, seconds }) => ({ type, weightKg, reps, seconds })),
        })),
      };
      set((s) => ({
        routines: [...s.routines, routine],
        syncQueue: queue(s.syncQueue, { kind: "routine", id: routine.id }),
      }));
      return routine.id;
    },

    addRoutines(routines) {
      set((s) => ({
        routines: [
          ...s.routines.map((r) => routines.find((x) => x.id === r.id) ?? r),
          ...routines.filter((x) => !s.routines.some((r) => r.id === x.id)),
        ],
        syncQueue: routines.reduce((q, r) => queue(q, { kind: "routine", id: r.id }), s.syncQueue),
      }));
    },

    updateProfile(patch) {
      set((s) => ({ profile: { ...s.profile, ...patch }, syncQueue: queue(s.syncQueue, { kind: "profile" }) }));
    },

    markSynced(op) {
      set((s) => ({ syncQueue: s.syncQueue.filter((o) => o !== op) }));
    },

    resetAll() {
      set({ ...INITIAL });
    },
  };
});
