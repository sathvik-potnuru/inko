import { describe, expect, it } from "vitest";
import {
  dayKey,
  daysThisWeek,
  estimatedMax,
  exerciseTrend,
  previousSets,
  suggestExercises,
  suggestNext,
  streakHint,
  weekStreak,
  workoutPRs,
  workoutVolume,
} from "../src/lib/stats";
import type { SetType, Workout } from "../src/lib/types";

let n = 0;
type S = [weightKg: number | null, reps: number | null, type?: SetType, done?: boolean];

/** A finished workout with one exercise. */
function workout(startedAt: string, exerciseId: string, sets: S[]): Workout {
  n++;
  return {
    id: `w${n}`,
    name: "Test",
    routineId: null,
    startedAt,
    endedAt: new Date(new Date(startedAt).getTime() + 3_600_000).toISOString(),
    notes: "",
    exercises: [
      {
        id: `e${n}`,
        exerciseId,
        restSeconds: 90,
        notes: "",
        sets: sets.map(([weightKg, reps, type = "normal", done = true], i) => ({
          id: `s${n}-${i}`,
          type,
          weightKg,
          reps,
          seconds: null,
          done,
        })),
      },
    ],
  };
}

describe("days and weeks", () => {
  it("counts a workout before 4 AM as the day before", () => {
    expect(dayKey(new Date(2026, 11, 27, 2, 0))).toBe("2026-12-26");
    expect(dayKey(new Date(2026, 11, 27, 5, 0))).toBe("2026-12-27");
  });

  it("counts distinct training days in the current week", () => {
    const fri = new Date(2026, 11, 25, 18).toISOString();
    const friAgain = new Date(2026, 11, 25, 20).toISOString();
    const lastWeek = new Date(2026, 11, 19, 18).toISOString();
    const ws = [workout(fri, "deadlift", [[100, 5]]), workout(friAgain, "deadlift", [[100, 5]]), workout(lastWeek, "deadlift", [[100, 5]])];
    expect(daysThisWeek(ws, new Date(2026, 11, 26, 12))).toBe(1);
  });

  it("counts weeks in a row that met the goal, without breaking on the current week", () => {
    const at = (d: number) => new Date(2026, 11, d, 18).toISOString();
    // Weeks starting 8 and 15 Dec meet a goal of 2; the current week (22 Dec) has 1 so far.
    const ws = [at(9), at(11), at(16), at(18), at(23)].map((t) => workout(t, "deadlift", [[100, 5]]));
    expect(weekStreak(ws, 2, new Date(2026, 11, 24, 12))).toBe(2);
    expect(weekStreak([...ws, workout(at(24), "deadlift", [[100, 5]])], 2, new Date(2026, 11, 24, 21))).toBe(3);
  });
});

it("says how to start a streak only when there is none", () => {
  expect(streakHint(0, 1, 4)).toBe("3 more days to start a streak");
  expect(streakHint(0, 3, 4)).toBe("1 more day to start a streak");
  expect(streakHint(2, 0, 4)).toBeNull();
});

describe("numbers", () => {
  it("estimates a max only for 1 to 12 reps", () => {
    expect(estimatedMax(100, 3)).toBeCloseTo(110);
    expect(estimatedMax(100, 13)).toBeNull();
    expect(estimatedMax(null, 5)).toBeNull();
  });

  it("adds only ticked sets to volume", () => {
    const w = workout("2026-12-20T10:00:00Z", "flat_barbell_bench", [[60, 10], [60, 8, "normal", false]]);
    expect(workoutVolume(w)).toBe(600);
  });

  it("gives last time's sets for the Previous column", () => {
    const old = workout("2026-12-10T10:00:00Z", "flat_barbell_bench", [[50, 10]]);
    const recent = workout("2026-12-20T10:00:00Z", "flat_barbell_bench", [[60, 8], [60, 6]]);
    expect(previousSets([old, recent], "flat_barbell_bench").map((s) => s.reps)).toEqual([8, 6]);
  });
});

describe("PRs", () => {
  const first = workout("2026-12-10T10:00:00Z", "flat_barbell_bench", [[60, 8]]);

  it("sets no PR the first time an exercise is done", () => {
    expect(workoutPRs(first, [first])).toEqual([]);
  });

  it("sets no PR for an equal set", () => {
    const same = workout("2026-12-12T10:00:00Z", "flat_barbell_bench", [[60, 8]]);
    expect(workoutPRs(same, [first, same])).toEqual([]);
  });

  it("sets PRs for a heavier set", () => {
    const better = workout("2026-12-14T10:00:00Z", "flat_barbell_bench", [[62.5, 8]]);
    const kinds = workoutPRs(better, [first, better]).map((p) => p.kind);
    expect(kinds).toEqual(["heaviest", "estimated_max", "set_volume"]);
  });

  it("ignores warm-up sets", () => {
    const warm = workout("2026-12-14T10:00:00Z", "flat_barbell_bench", [[80, 8, "warmup"], [60, 8]]);
    expect(workoutPRs(warm, [first, warm])).toEqual([]);
  });

  it("counts most reps for exercises without weight", () => {
    const a = workout("2026-12-10T10:00:00Z", "push_up", [[null, 20]]);
    const b = workout("2026-12-12T10:00:00Z", "push_up", [[null, 25]]);
    expect(workoutPRs(b, [a, b]).map((p) => [p.kind, p.value])).toEqual([["most_reps", 25]]);
  });
});

describe("next-weight suggestion", () => {
  const at = (d: number) => `2026-12-${String(d).padStart(2, "0")}T10:00:00Z`;

  it("needs two workouts", () => {
    expect(suggestNext([workout(at(10), "flat_barbell_bench", [[60, 12]])], "flat_barbell_bench")).toBeNull();
  });

  it("adds 2.5 kg for upper body when every set reached 12", () => {
    const ws = [workout(at(10), "flat_barbell_bench", [[60, 10]]), workout(at(12), "flat_barbell_bench", [[60, 12], [60, 12]])];
    expect(suggestNext(ws, "flat_barbell_bench")).toMatchObject({ weightKg: 62.5, reps: 8 });
  });

  it("adds 5 kg for legs", () => {
    const ws = [workout(at(10), "back_squat", [[100, 10]]), workout(at(12), "back_squat", [[100, 12]])];
    expect(suggestNext(ws, "back_squat")).toMatchObject({ weightKg: 105 });
  });

  it("keeps the weight and adds a rep in the 8 to 12 range", () => {
    const ws = [workout(at(10), "flat_barbell_bench", [[60, 8]]), workout(at(12), "flat_barbell_bench", [[60, 9], [60, 10]])];
    expect(suggestNext(ws, "flat_barbell_bench")).toMatchObject({ weightKg: 60, reps: 10 });
  });

  it("goes about 10% lighter after two workouts below 8", () => {
    const ws = [workout(at(10), "flat_barbell_bench", [[80, 6]]), workout(at(12), "flat_barbell_bench", [[80, 5]])];
    expect(suggestNext(ws, "flat_barbell_bench")).toMatchObject({ weightKg: 72.5 });
  });
});

describe("one exercise over two months", () => {
  const now = new Date("2026-12-27T12:00:00Z").getTime();
  const bench = "flat_barbell_bench";
  // Newest first, as the app keeps them.
  const list = [
    workout("2026-12-20T10:00:00Z", bench, [[60, 10], [70, 3]]),
    workout("2026-11-20T10:00:00Z", bench, [[100, 1, "warmup"], [50, 6]]),
    workout("2026-09-01T10:00:00Z", bench, [[120, 5]]),
  ];

  it("leaves out older workouts and warm-ups", () => {
    const max = exerciseTrend(list, bench, "max", now)!;
    expect(max.points).toEqual([60, 80]);
    expect(max.value).toBe(80);
    expect(max.change).toBe(20);
  });

  it("adds up volume and finds the best set", () => {
    expect(exerciseTrend(list, bench, "volume", now)).toMatchObject({ points: [300, 810], value: 1110 });
    expect(exerciseTrend(list, bench, "best", now)!.set).toMatchObject({ weightKg: 60, reps: 10 });
  });

  it("is empty when it wasn't done lately, and has no change after one time", () => {
    expect(exerciseTrend(list.slice(2), bench, "max", now)).toBeNull();
    expect(exerciseTrend(list.slice(0, 1), bench, "max", now)!.change).toBeNull();
  });

  it("suggests exercises for the same muscles that aren't in the workout or on the avoid list", () => {
    const ideas = suggestExercises(list[0]!, list, () => false);
    expect(ideas).toHaveLength(3);
    expect(ideas.every((e) => e.muscleGroup === "chest" && e.id !== bench)).toBe(true);
    expect(suggestExercises(list[0]!, list, (id) => id === ideas[0]!.id).map((e) => e.id)).not.toContain(ideas[0]!.id);
  });
});
