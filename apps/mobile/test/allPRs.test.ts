import { expect, it } from "vitest";
import { allPRs, finished, workoutPRs } from "../src/lib/stats";
import type { SetType, Workout } from "../src/lib/types";

/** Numbers that look random but are the same every time. */
function dice(seed: number) {
  return (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * n);
  };
}
const IDS = ["flat_barbell_bench", "back_squat", "deadlift", "pull_up", "push_up", "plank", "barbell_row", "overhead_press"];
const TYPES: SetType[] = ["normal", "normal", "normal", "warmup", "failure", "drop"];

function history(count: number, seed: number, perWorkout = 5): Workout[] {
  const roll = dice(seed);
  return Array.from({ length: count }, (_, i) => {
    // Now and then two start at the same moment.
    const at = new Date(Date.UTC(2021, 0, 1) + (i - (roll(12) === 0 ? 1 : 0)) * 33 * 3_600_000).toISOString();
    return {
      id: `w${i}`, name: "W", routineId: null, startedAt: at, endedAt: roll(20) === 0 ? null : at, notes: "",
      exercises: Array.from({ length: perWorkout }, (_, e) => ({
        id: `w${i}e${e}`, exerciseId: IDS[roll(IDS.length)]!, restSeconds: 60, notes: "",
        sets: Array.from({ length: 4 }, (_, k) => ({
          id: `w${i}e${e}s${k}`, type: TYPES[roll(TYPES.length)]!, done: roll(8) > 0,
          weightKg: roll(6) === 0 ? null : 20 + roll(20) * 2.5, reps: roll(9) === 0 ? null : 1 + roll(15), seconds: roll(3) === 0 ? 10 + roll(90) : null,
        })),
      })),
    };
  });
}

/** How it was done before: each workout compared with all earlier ones. */
const oldWay = (workouts: Workout[]) => finished(workouts).flatMap((w) => workoutPRs(w, workouts)).sort((a, b) => b.at.localeCompare(a.at));

it("finds exactly the PRs that comparing every pair finds", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const workouts = history(40, seed);
    const shuffled = seed % 2 ? workouts : [...workouts].reverse();
    expect(allPRs(shuffled)).toEqual(oldWay(shuffled));
  }
  expect(allPRs(history(40, 1)).length).toBeGreaterThan(5);
});

it("stays fast with 5 years of workouts", () => {
  const workouts = history(1300, 7, 6);
  const started = performance.now();
  allPRs(workouts);
  // It takes about 0.02 s. The old way took 9 s, so this fails only if that comes back.
  expect(performance.now() - started).toBeLessThan(500);
});
