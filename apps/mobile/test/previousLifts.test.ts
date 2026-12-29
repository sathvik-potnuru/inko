import { expect, it } from "vitest";
import { bestLifts } from "../src/lib/previousLifts";
import type { Workout, WorkoutSet } from "../src/lib/types";

const set = (x: Partial<WorkoutSet>) => ({ id: "s", type: "normal", weightKg: null, reps: null, seconds: null, done: true, ...x }) as WorkoutSet;
const workout = (...sets: WorkoutSet[][]) => ({ exercises: sets.map((s, i) => ({ id: `e${i}`, exerciseId: "back_squat", sets: s })) }) as unknown as Workout;

it("shows the heaviest finished set, without warm-ups", () => {
  const w = workout([set({ weightKg: 90, reps: 1, type: "warmup" }), set({ weightKg: 60, reps: 8 }), set({ weightKg: 60, reps: 10 }), set({ weightKg: 80, reps: 5, done: false })]);
  expect(bestLifts(w, "kg").map((l) => l.best)).toEqual(["60 kg × 10"]);
});

it("handles sets without a weight, timed sets and exercises that weren't done", () => {
  expect(bestLifts(workout([set({ reps: 12 })], [set({ seconds: 60 })], [set({ reps: 5, done: false })]), "kg")).toHaveLength(2);
  expect(bestLifts(workout([set({ reps: 12 })]), "kg")[0]!.best).toBe("12 reps");
});
