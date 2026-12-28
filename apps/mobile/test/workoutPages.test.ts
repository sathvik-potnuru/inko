import { expect, it, vi } from "vitest";
import type { Workout, WorkoutExercise, WorkoutSet } from "../src/lib/types";
import { applyVoice } from "../src/lib/voice";
import { ADD, firstPage, pageAfterChange, setCounts } from "../src/lib/workoutPages";

let nextId = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `new${++nextId}` }));

// Sets from a routine have a goal. Ones voice or Add set made don't.
const set = (done: boolean, planned = true): WorkoutSet => ({
  id: `s${++nextId}`, type: "normal", weightKg: 60, reps: 8, seconds: null, done,
  ...(planned ? { goal: { weightKg: 60, reps: 8, seconds: null } } : {}),
});
const row = (id: string, exerciseId: string, sets: WorkoutSet[]): WorkoutExercise => ({ id, exerciseId, restSeconds: 30, notes: "", sets });
const workout = (exercises: WorkoutExercise[]): Workout => ({
  id: "w1", name: "Push 1", routineId: null, startedAt: "2026-12-27T10:00:00.000Z", endedAt: null, notes: "", exercises,
});
const tick = (w: Workout, rowId: string): Workout => ({
  ...w,
  exercises: w.exercises.map((e) => (e.id === rowId ? { ...e, sets: e.sets.map((s, i) => (i === e.sets.findIndex((x) => !x.done) ? { ...s, done: true } : s)) } : e)),
});
const voice = (w: Workout, exercise_id: string, reps: number | null) => {
  const result = applyVoice(w, [], [{ type: "log_sets", exercise_id, mode: "add", groups: [{ sets: 1, reps, weight_kg: 12 }] }], { unit: "kg", defaultRestSeconds: 90 });
  if (!result.ok) throw new Error(result.message);
  return result.workout;
};

it("stays on an exercise until its last planned set is done, then moves on", () => {
  const start = workout([row("bench", "flat_barbell_bench", [set(true), set(false), set(false)]), row("press", "overhead_press", [set(false)])]);
  const second = tick(start, "bench");
  expect(pageAfterChange(setCounts(start.exercises), second.exercises)).toBe("bench");
  const third = tick(second, "bench");
  expect(pageAfterChange(setCounts(second.exercises), third.exercises)).toBe("press");
});

it("stays on the exercise when the final planned set is done", () => {
  const start = workout([row("bench", "flat_barbell_bench", [set(true), set(false)])]);
  expect(pageAfterChange(setCounts(start.exercises), tick(start, "bench").exercises)).toBe("bench");
});

it("stays on the exercise when voice adds a set on top of a full one", () => {
  const start = workout([row("bench", "flat_barbell_bench", [set(true), set(true)])]);
  const after = voice(start, "flat_barbell_bench", 8);
  expect(after.exercises[0]!.sets).toHaveLength(3);
  expect(pageAfterChange(setCounts(start.exercises), after.exercises)).toBe("bench");
});

it("shows an exercise voice just added, with or without the reps", () => {
  const start = workout([row("bench", "flat_barbell_bench", [set(true), set(true)])]);
  for (const reps of [10, null]) {
    const after = voice(start, "lateral_raise", reps);
    const added = after.exercises.find((e) => e.exerciseId === "lateral_raise")!;
    expect(pageAfterChange(setCounts(start.exercises), after.exercises)).toBe(added.id);
  }
});

it("stays put when nothing was ticked or added", () => {
  const start = workout([row("bench", "flat_barbell_bench", [set(false)])]);
  expect(pageAfterChange(setCounts(start.exercises), start.exercises)).toBeNull();
});

it("stays on an exercise voice added when its reps come next", () => {
  const start = workout([row("bench", "flat_barbell_bench", [set(true), set(true)])]);
  const added = voice(start, "lateral_raise", null);
  const id = added.exercises.find((e) => e.exerciseId === "lateral_raise")!.id;
  const reps = tick(added, id);
  expect(pageAfterChange(setCounts(added.exercises), reps.exercises)).toBe(id);
});

it("stays when the last set of an exercise with no plan is ticked", () => {
  const start = workout([row("curl", "dumbbell_curl", [set(true, false), set(false, false)]), row("press", "overhead_press", [set(false)])]);
  expect(pageAfterChange(setCounts(start.exercises), tick(start, "curl").exercises)).toBe("curl");
});

it("never goes back to an exercise that was started", () => {
  // Bench has a set with no reps left over. Voice then does the last planned face pull.
  const start = workout([row("bench", "flat_barbell_bench", [set(true), set(false)]), row("pull", "face_pull", [set(false)]), row("press", "overhead_press", [set(true)])]);
  expect(pageAfterChange(setCounts(start.exercises), tick(start, "pull").exercises)).toBe("pull");
});

it("goes back for an exercise that was skipped", () => {
  const start = workout([row("bench", "flat_barbell_bench", [set(false)]), row("pull", "face_pull", [set(false)])]);
  expect(pageAfterChange(setCounts(start.exercises), tick(start, "pull").exercises)).toBe("bench");
});

it("stays after a set added on top of the plan, though it copies the goal", () => {
  const start = workout([row("bench", "flat_barbell_bench", [set(true)]), row("press", "overhead_press", [set(false)])]);
  const more = workout([row("bench", "flat_barbell_bench", [set(true), set(false)]), start.exercises[1]!]);
  const counts = setCounts(more.exercises, setCounts(start.exercises));
  expect(pageAfterChange(counts, tick(more, "bench").exercises)).toBe("bench");
});

it("opens a workout on the first exercise with a set left", () => {
  expect(firstPage([row("bench", "flat_barbell_bench", [set(true)]), row("press", "overhead_press", [set(false)])])).toBe("press");
  expect(firstPage([row("bench", "flat_barbell_bench", [set(true)])])).toBe("bench");
  expect(firstPage([])).toBe(ADD);
});
