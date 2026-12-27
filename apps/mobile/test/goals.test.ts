import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkoutSet } from "../src/lib/types";

let nextId = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `id${++nextId}` }));
const { goalResult, goalText, resultText, workoutGoals } = await import("../src/lib/goals");
const { INITIAL, useStore } = await import("../src/store");

const goal = { weightKg: 60, reps: 8, seconds: null };
const set = (patch: Partial<WorkoutSet>): WorkoutSet => ({ id: "s", type: "normal", weightKg: 60, reps: 8, seconds: null, done: true, goal, ...patch });
const store = () => useStore.getState();
const row = () => store().active!.exercises[0]!;

beforeEach(() => {
  useStore.setState({
    ...INITIAL,
    routines: [
      {
        id: "r", name: "Push", notes: "", createdAt: "2026-12-26T09:00:00.000Z",
        exercises: [
          { id: "re", exerciseId: "flat_barbell_bench", restSeconds: 0, notes: "", sets: [1, 2, 3].map(() => ({ type: "normal" as const, ...goal })) },
        ],
      },
    ],
  });
  store().startWorkout("r");
});

describe("one set", () => {
  it("compares what was done with the goal", () => {
    expect(goalResult(set({}))?.met).toBe(true);
    expect(goalResult(set({ weightKg: 65, reps: 9 }))?.met).toBe(true);
    const missed = goalResult(set({ weightKg: 55, reps: 6 }))!;
    expect(missed).toMatchObject({ met: false, repsShort: 2, kgShort: 5 });
    expect(resultText(missed, "kg")).toBe("2 reps and 5 kg short");
  });

  it("says nothing without a goal or before the set is done", () => {
    expect(goalResult(set({ goal: null }))).toBeNull();
    expect(goalResult(set({ done: false }))).toBeNull();
  });

  it("puts the goal into words", () => {
    expect(goalText(goal, "flat_barbell_bench", "kg")).toBe("60 kg × 8");
    expect(goalText({ weightKg: null, reps: 1, seconds: null }, "push_up", "kg")).toBe("1 rep");
    expect(goalText({ weightKg: null, reps: null, seconds: 45 }, "plank", "kg")).toBe("45s");
  });
});

describe("a workout from a routine", () => {
  it("keeps the plan when the numbers change", () => {
    store().updateSet(row().id, row().sets[0]!.id, { reps: 6 });
    store().toggleSetDone(row().id, row().sets[0]!.id);
    expect(row().sets[0]).toMatchObject({ reps: 6, done: true, goal: { reps: 8 } });
    expect(workoutGoals(store().active!)).toEqual({ planned: 3, done: 1, met: 0 });
  });

  it("still counts planned sets that were skipped", () => {
    store().toggleSetDone(row().id, row().sets[0]!.id);
    store().finishWorkout();
    expect(workoutGoals(store().workouts[0]!)).toEqual({ planned: 3, done: 1, met: 1 });
  });

  it("moves copied numbers along when the goal changes, but not ones the person typed", () => {
    const id = row().sets[0]!.id;
    store().updateSet(row().id, id, { weightKg: 50 });
    store().setGoal(row().id, id, { weightKg: 70, reps: 10, seconds: null });
    expect(row().sets[0]).toMatchObject({ weightKg: 50, reps: 10, goal: { weightKg: 70, reps: 10 } });
  });

  it("removes a goal, and an empty one counts as none", () => {
    const id = row().sets[0]!.id;
    store().setGoal(row().id, id, { weightKg: null, reps: null, seconds: null });
    expect(row().sets[0]!.goal).toBeNull();
    expect(row().sets[0]!.reps).toBe(8);
  });
});
