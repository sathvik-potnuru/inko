import { expect, it } from "vitest";
import { warmupFor, WARMUPS } from "../src/lib/warmup";

const ids = (exercises: string[], injuries: Parameters<typeof warmupFor>[1] = []) => warmupFor(exercises, injuries).map((w) => w.id);

it("suits the workout", () => {
  expect(ids(["flat_barbell_bench", "triceps_pushdown"])).toEqual(["march", "shoulder_rolls", "arm_circles", "hip_hinge"]);
  expect(ids(["back_squat", "leg_curl"])).toEqual(["march", "easy_squats", "leg_swings", "hip_hinge"]);
});

it("gives a mix of up to five for an empty or mixed workout", () => {
  expect(ids([])).toHaveLength(5);
  expect(ids(["flat_barbell_bench", "back_squat"])).toEqual(ids([]));
});

it("leaves out what loads an injury, and always has something", () => {
  expect(ids(["overhead_press"], ["shoulder"])).not.toContain("arm_circles");
  const all = [...new Set(WARMUPS.flatMap((w) => w.loads))];
  expect(ids(["back_squat"], all)).toEqual(["march"]);
});
