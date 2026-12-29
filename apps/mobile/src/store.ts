/**
 * The app's single store: what the screens read and change. src/db/persist.ts
 * loads it from the device's database at start and writes every change
 * back. Each change to a workout, routine or profile also goes into
 * `syncQueue`, which src/lib/sync.ts sends to Supabase in the background. It
 * also brings in what other devices changed.
 */
import type { Voice } from "@inko/shared";
import { create } from "zustand";
import { exerciseKind, setCustomExercises, type CustomExercise } from "./lib/exercises";
import { withDay } from "./lib/dayLog";
import { hasGoal } from "./lib/goals";
import { GREETER_DEFAULT, type GreeterSettings } from "./lib/greeter";
import { RECAP_DEFAULT, type RecapSettings } from "./lib/recap";
import { NO_REMINDERS, type Reminders } from "./lib/reminders";
import { injuriesHit, type BodyArea } from "./lib/injuries";
import { suggestedNumbers } from "./lib/nextSet";
import { newId } from "./lib/id";
import type { Lang } from "./lib/signInText";
import { readyExercises, type Plan } from "./lib/plan";
import { previousSets } from "./lib/stats";
import type { DayLog, PlannedSet, Post, Profile, Routine, SetGoal, SetType, SyncOp, Workout, WorkoutExercise, WorkoutSet } from "./lib/types";
import { INKO_LETTERING, type Lettering } from "./lib/lettering";
import { INKO_LOOKS, type Looks } from "./lib/themes";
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
  /**
   * When each thing in Supabase last changed, as of the last time this device
   * downloaded it: "workout:<id>" to its `updated_at`. A different time there
   * means another device changed it (src/lib/pull.ts).
   */
  cloudSeen: Record<string, string>;
  /** Light, dark or auto. Belongs to this phone, so it isn't synced. */
  theme: ThemeChoice;
  /** The colours chosen for light and for dark. Belongs to this phone too. */
  looks: Looks;
  /** The font, font style and font size. Belongs to this phone too. */
  lettering: Lettering;
  /** Chosen on the sign-in pages. Null until then. Belongs to this phone, like the theme. */
  language: Lang | null;
  /** Workouts open already listening. Belongs to this phone. */
  handsFree: boolean;
  /**
   * The account this phone is signed in to, or null for a guest. Kept apart from
   * the login itself, so the app still knows whose data this is if the login ends.
   */
  accountEmail: string | null;
  /** Used to warn about exercises. Health data, so it stays on this phone. */
  injuries: BodyArea[];
  /** Exercises the person made. Sent to Supabase with the profile. */
  customExercises: CustomExercise[];
  /** Workouts posted with photos and words, newest first. Sent to Supabase for the person's spaces. */
  posts: Post[];
  /** Body and food, newest day first. Sent to Supabase, and never shown to anyone else. */
  days: DayLog[];
  /** Grams of protein a day the person wants, or null. Only on this phone. */
  proteinGoal: number | null;
  /** The roadmap or goals in use, read from a photo or PDF. Only on this phone. */
  plan: Plan | null;
  /** One that was just read and still has to be checked. */
  planDraft: Plan | null;
  /** Whether Inko says its voice replies aloud. Belongs to this phone, like the theme. */
  speakReplies: boolean;
  /** The voice Inko speaks with. */
  voice: Voice;
  /** Whether Inko asks again when it isn't sure what was said. Belongs to this phone. */
  doubleCheck: boolean;
  /** When the phone reminds the person to train. Only on this phone, and cleared on log out. */
  reminders: Reminders;
  /** When to show the story of a day or week. Only on this phone, and cleared on log out. */
  recap: RecapSettings;
  /** The cat that says hello. Only on this phone, and cleared on log out. */
  greeter: GreeterSettings;
}

/** Everything the store holds, for swapping it all at once (see db/persist.ts). */
export type StoreData = Data;

interface Actions {
  // Workouts
  /** @param skipInjured leaves out the routine's exercises that load an injury */
  startWorkout(routineId?: string, skipInjured?: boolean): void;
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
  /** Changes or removes a set's goal. Numbers that were only copied from the old goal follow it. */
  setGoal(workoutExerciseId: string, setId: string, goal: SetGoal | null): void;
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

  // Feed
  /** One post per workout: posting again replaces it. */
  addPost(post: Pick<Post, "workoutId" | "caption" | "photos" | "audience">): void;
  removePost(id: string): void;
  /** Removes a workout's post by its workout, also one made on another phone. */
  removePostOf(workoutId: string): void;

  // Body and food
  /** Changes some of a day's numbers. null removes one. */
  logDay(day: string, patch: Partial<Omit<DayLog, "id">>): void;

  // Plan from a photo or PDF
  setPlanDraft(plan: Plan | null): void;
  updatePlanDraft(updater: (draft: Plan) => Plan): void;
  /** Puts the checked plan in use. Lines without an exercise are left out. */
  savePlan(): void;
  removePlan(): void;
  /** Starts a day of the plan, or adds it to the workout that's going. */
  startPlanDay(dayId: string): void;

  // Profile and sync
  updateProfile(patch: Partial<Profile>): void;
  toggleInjury(area: BodyArea): void;
  /** Adds an exercise, or changes the one with this id. Returns its id. */
  saveCustomExercise(exercise: Omit<CustomExercise, "id" | "removed">, id?: string): string;
  /** Takes it off the list. Past workouts and routines keep it. */
  removeCustomExercise(id: string): void;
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
  cloudSeen: {},
  theme: "auto",
  looks: INKO_LOOKS,
  lettering: INKO_LETTERING,
  language: null,
  handsFree: false,
  accountEmail: null,
  injuries: [],
  customExercises: [],
  posts: [],
  days: [],
  proteinGoal: null,
  plan: null,
  planDraft: null,
  speakReplies: true,
  voice: "male",
  doubleCheck: true,
  reminders: NO_REMINDERS,
  recap: RECAP_DEFAULT,
  greeter: GREETER_DEFAULT,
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
  const numbers = { weightKg: p.weightKg, reps: p.reps, seconds: p.seconds };
  return { id: newId(), type: p.type, ...numbers, done: false, ...(hasGoal(numbers) ? { goal: numbers } : {}) };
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

    startWorkout(routineId, skipInjured = false) {
      if (get().active) return;
      const { injuries } = get();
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
          exercises: (routine?.exercises ?? []).filter((re) => !skipInjured || injuriesHit(re.exerciseId, injuries).length === 0).map((re) => ({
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
      const goalSets = active.exercises.reduce((n, e) => n + e.sets.filter((s) => hasGoal(s.goal)).length, 0) || null;
      const workout: Workout = { ...active, name, exercises, endedAt: new Date().toISOString(), ...(goalSets ? { goalSets } : {}) };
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
        if (hasGoal(last?.goal)) next.goal = last.goal;
        return { ...e, sets: [...e.sets, next] };
      });
    },

    removeSet(weId, setId) {
      editExercise(weId, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) }));
    },

    updateSet(weId, setId, patch) {
      editExercise(weId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));
    },

    setGoal(weId, setId, goal) {
      editExercise(weId, (e) => ({
        ...e,
        sets: e.sets.map((s) => {
          if (s.id !== setId) return s;
          const old = s.goal;
          const next: WorkoutSet = { ...s, goal: hasGoal(goal) ? goal : null };
          if (s.done || !hasGoal(old) || !hasGoal(goal)) return next;
          for (const part of ["weightKg", "reps", "seconds"] as const) {
            if (old[part] !== null && s[part] === old[part]) next[part] = goal[part];
          }
          return next;
        }),
      }));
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

      // Empty boxes take the numbers the row shows faintly.
      const hint = suggestedNumbers(exercise.sets, index, previousSets(get().workouts, exercise.exerciseId));
      const filled: WorkoutSet = {
        ...current,
        weightKg: current.weightKg ?? hint.weightKg,
        reps: current.reps ?? hint.reps,
        seconds: current.seconds ?? hint.seconds,
      };
      if (!hasValue(filled, exercise.exerciseId)) return false;

      get().updateSet(weId, setId, { ...filled, done: true });
      if (exercise.restSeconds > 0) get().startRest(exercise.restSeconds);
      return true;
    },

    deleteWorkout(id) {
      set((s) => ({
        workouts: s.workouts.filter((w) => w.id !== id),
        posts: s.posts.some((p) => p.workoutId === id) ? s.posts.filter((p) => p.workoutId !== id) : s.posts,
        // The post goes with the workout, but its photos are files that have to be deleted too.
        syncQueue: queue(queue(s.syncQueue, { kind: "workout", id }), { kind: "post", id }),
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

    addPost(post) {
      set((s) => ({
        posts: [{ ...post, caption: post.caption.trim(), id: newId(), createdAt: new Date().toISOString() }, ...s.posts.filter((p) => p.workoutId !== post.workoutId)],
        syncQueue: queue(s.syncQueue, { kind: "post", id: post.workoutId }),
      }));
    },

    removePost(id) {
      set((s) => {
        const post = s.posts.find((p) => p.id === id);
        return post ? { posts: s.posts.filter((p) => p !== post), syncQueue: queue(s.syncQueue, { kind: "post", id: post.workoutId }) } : s;
      });
    },

    removePostOf(workoutId) {
      set((s) => ({ posts: s.posts.filter((p) => p.workoutId !== workoutId), syncQueue: queue(s.syncQueue, { kind: "post", id: workoutId }) }));
    },

    logDay(day, patch) {
      set((s) => ({ days: withDay(s.days, day, patch), syncQueue: queue(s.syncQueue, { kind: "day", id: day }) }));
    },

    setPlanDraft(planDraft) {
      set({ planDraft });
    },

    updatePlanDraft(updater) {
      const draft = get().planDraft;
      if (draft) set({ planDraft: updater(draft) });
    },

    savePlan() {
      const draft = get().planDraft;
      if (!draft) return;
      const days = draft.days
        .map((d) => ({ ...d, exercises: d.exercises.filter((e) => e.exerciseId !== null) }))
        .filter((d) => d.exercises.length > 0);
      if (days.length > 0) set({ plan: { ...draft, days }, planDraft: null });
    },

    removePlan() {
      set({ plan: null });
    },

    startPlanDay(dayId) {
      const day = get().plan?.days.find((d) => d.id === dayId);
      if (!day) return;
      const exercises = readyExercises(day).map(
        (e): WorkoutExercise => ({ ...newWorkoutExercise(e.exerciseId), sets: e.sets.length ? e.sets.map(fromPlanned) : [emptySet()] }),
      );
      const going = get().active;
      if (!going) {
        get().startWorkout();
        if (day.label) get().updateActive({ name: day.label });
      }
      editActive((list) => [...list, ...exercises]);
      const workoutId = get().active!.id;
      set((s) => ({ plan: s.plan && { ...s.plan, days: s.plan.days.map((d) => (d.id === dayId ? { ...d, workoutId } : d)) } }));
    },

    updateProfile(patch) {
      set((s) => ({ profile: { ...s.profile, ...patch }, syncQueue: queue(s.syncQueue, { kind: "profile" }) }));
    },

    toggleInjury(area) {
      set((s) => ({ injuries: s.injuries.includes(area) ? s.injuries.filter((a) => a !== area) : [...s.injuries, area] }));
    },

    saveCustomExercise(exercise, id = `custom_${newId()}`) {
      const saved: CustomExercise = { ...exercise, id, name: exercise.name.trim() };
      set((s) => ({
        customExercises: s.customExercises.some((e) => e.id === id)
          ? s.customExercises.map((e) => (e.id === id ? saved : e))
          : [saved, ...s.customExercises],
        syncQueue: queue(s.syncQueue, { kind: "profile" }),
      }));
      return id;
    },

    removeCustomExercise(id) {
      set((s) => ({
        customExercises: s.customExercises.map((e) => (e.id === id ? { ...e, removed: true } : e)),
        syncQueue: queue(s.syncQueue, { kind: "profile" }),
      }));
    },

    markSynced(op) {
      set((s) => ({ syncQueue: s.syncQueue.filter((o) => o !== op) }));
    },

    resetAll() {
      set({ ...INITIAL });
    },
  };
});

// Added first, so names are known before any screen redraws.
useStore.subscribe((s, prev) => {
  if (s.customExercises !== prev.customExercises) setCustomExercises(s.customExercises);
});
