import { expect, it, vi } from "vitest";
import { EXERCISES } from "@inko/shared";
import { exerciseKind } from "../src/lib/exercises";
import { MOVES } from "../src/lib/moves";
import { readyExercises } from "../src/lib/plan";
import { isReadyMade, isUntouched, musclesOf, planFromReady, READY_PLANS } from "../src/lib/readyPlans";

let n = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `id${++n}` }));

const known = new Set(EXERCISES.map((e) => e.id));

it.each(READY_PLANS)("$title has real exercises, a figure and one day per weekday", (ready) => {
  expect(ready.days.flatMap((d) => d.lines.map(([id]) => id)).filter((id) => !known.has(id))).toEqual([]);
  expect(MOVES[ready.figure]).toBeDefined();
  const days = ready.days.map((d) => d.weekday);
  expect(days).toEqual([...new Set(days)].sort((a, b) => a - b));
  for (const d of ready.days) expect(new Set(d.lines.map(([id]) => id)).size).toBe(d.lines.length);
});

it("gives each plan its own picture", () => {
  expect(new Set(READY_PLANS.map((p) => p.figure)).size).toBe(READY_PLANS.length);
});

it("becomes a plan with goals, no weights, and seconds for held exercises", () => {
  for (const ready of READY_PLANS) {
    const plan = planFromReady(ready);
    expect(isReadyMade(plan)).toBe(true);
    for (const day of plan.days) {
      for (const { exerciseId, sets } of readyExercises(day)) {
        const timed = exerciseKind(exerciseId) === "duration";
        for (const s of sets) expect(s).toMatchObject({ weightKg: null, reps: timed ? null : expect.any(Number), seconds: timed ? expect.any(Number) : null });
      }
    }
  }
});

it("lists a day's muscles, the most trained first", () => {
  expect(musclesOf(READY_PLANS.find((p) => p.id === "ppl")!.days[0]!)).toEqual(["chest", "shoulders", "arms"]);
});

it("knows when a ready-made plan was changed", () => {
  const plan = planFromReady(READY_PLANS[0]!);
  expect(isUntouched(plan)).toBe(true);
  plan.days[0]!.exercises[0]!.sets[0]!.weightKg = 60;
  expect(isUntouched(plan)).toBe(false);
});
