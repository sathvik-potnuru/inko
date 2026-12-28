import { beforeEach, describe, expect, it, vi } from "vitest";
import { formatSeconds } from "../src/lib/format";
import { suggestedNumbers } from "../src/lib/nextSet";
import type { SetType, WorkoutSet } from "../src/lib/types";
import { useStore } from "../src/store";

let nextId = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `id${++nextId}` }));

const set = (weightKg: number | null, type: SetType = "normal", more: Partial<WorkoutSet> = {}): WorkoutSet => ({ id: String(++nextId), type, weightKg, reps: null, seconds: null, done: false, ...more });

describe("suggestedNumbers", () => {
  it("copies today's weight to the next sets, but not the reps", () => {
    const sets = [set(60, "normal", { reps: 8, done: true }), set(null), set(null)];
    expect(suggestedNumbers(sets, 1, [])).toEqual({ weightKg: 60, reps: null, seconds: null });
    expect(suggestedNumbers(sets, 2, []).weightKg).toBe(60);
    expect(suggestedNumbers(sets, 0, []).weightKg).toBeNull();
  });

  it("uses the nearest set with a weight", () => {
    expect(suggestedNumbers([set(60), set(65), set(null)], 2, []).weightKg).toBe(65);
  });

  it("keeps the goal and last time first", () => {
    const sets = [set(60), set(null, "normal", { goal: { weightKg: 70, reps: 5, seconds: null } }), set(null)];
    const last = [set(50), set(50), set(55, "normal", { reps: 9 })];
    expect(suggestedNumbers(sets, 1, last)).toEqual({ weightKg: 70, reps: 5, seconds: null });
    expect(suggestedNumbers(sets, 2, last)).toEqual({ weightKg: 55, reps: 9, seconds: null });
  });

  it("doesn't copy a warm-up's weight to a real set, or any weight to a drop set", () => {
    expect(suggestedNumbers([set(20, "warmup"), set(null)], 1, []).weightKg).toBeNull();
    expect(suggestedNumbers([set(20, "warmup"), set(null, "warmup")], 1, []).weightKg).toBe(20);
    expect(suggestedNumbers([set(60), set(null, "drop")], 1, []).weightKg).toBeNull();
    expect(suggestedNumbers([set(60), set(40, "drop"), set(null)], 2, []).weightKg).toBe(60);
    expect(suggestedNumbers([set(60), set(null, "failure")], 1, []).weightKg).toBe(60);
  });
});

describe("ticking a set", () => {
  beforeEach(() => useStore.getState().resetAll());

  it("saves the weight that was shown", () => {
    const store = () => useStore.getState();
    store().startWorkout();
    store().addExercises(["flat_barbell_bench"]);
    const row = () => store().active!.exercises[0]!;
    store().addSet(row().id);
    const [first, second] = row().sets;
    store().updateSet(row().id, first!.id, { weightKg: 60, reps: 8 });
    store().toggleSetDone(row().id, first!.id);
    // The reps are still missing, so it isn't saved yet.
    expect(store().toggleSetDone(row().id, second!.id)).toBe(false);
    store().updateSet(row().id, second!.id, { reps: 7 });
    expect(store().toggleSetDone(row().id, second!.id)).toBe(true);
    expect(row().sets[1]).toMatchObject({ weightKg: 60, reps: 7, done: true });
  });
});

it("shows a plank in seconds and cardio in minutes", () => {
  expect([45, 90, 120, 1200, 1230, 4500].map(formatSeconds)).toEqual(["45s", "90s", "2 min", "20 min", "20 min 30s", "75 min"]);
});
