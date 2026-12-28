import { expect, it } from "vitest";
import { nextUp } from "../src/lib/glance";
import type { WorkoutExercise, WorkoutSet } from "../src/lib/types";

const set = (over: Partial<WorkoutSet>) => ({ id: "s", type: "normal", weightKg: null, reps: null, seconds: null, done: false, goal: null, ...over }) as WorkoutSet;
const exercise = (exerciseId: string, sets: WorkoutSet[]) => ({ id: "e", exerciseId, notes: "", restSeconds: 30, sets }) as WorkoutExercise;
const goal = { weightKg: 50, reps: 10, seconds: null };

it("shows the first set that isn't done, from the row and then its goal", () => {
  const bench = exercise("flat_barbell_bench", [set({ done: true, weightKg: 60, reps: 8 }), set({ weightKg: 62.5, goal } as Partial<WorkoutSet>)]);
  expect(nextUp(bench, [], "kg")).toEqual({ number: 2, total: 2, values: [{ value: "62.5", unit: "kg" }, { value: "10", unit: "reps" }] });
});

it("shows seconds for a hold, and only reps without a weight", () => {
  expect(nextUp(exercise("plank", [set({ goal: { weightKg: null, reps: null, seconds: 30 } } as Partial<WorkoutSet>)]), [], "kg").values).toEqual([{ value: "30", unit: "seconds" }]);
  expect(nextUp(exercise("push_up", [set({ reps: 12 })]), [], "kg").values).toEqual([{ value: "12", unit: "reps" }]);
});

it("has nothing to show when there is no number yet, or every set is done", () => {
  expect(nextUp(exercise("flat_barbell_bench", [set({})]), [], "kg")).toEqual({ number: 1, total: 1, values: [] });
  expect(nextUp(exercise("flat_barbell_bench", [set({ done: true, reps: 8 })]), [], "kg").number).toBe(0);
});
