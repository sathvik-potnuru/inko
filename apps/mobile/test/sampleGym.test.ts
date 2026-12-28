/** The demo's data has to look right on any day someone opens it, so most checks run for a whole week. */
import { describe, expect, it, vi } from "vitest";
import { nextStep, STEPS, stepsFromChange, stepsFromPage, wordsToSay } from "../src/lib/guide";
import { sampleGym } from "../src/lib/sampleGym";
import { allPRs, dayKey, daysThisWeek, exerciseBests, weeklyTotals, weekStreak, workoutPRs } from "../src/lib/stats";
import { suggestToday } from "../src/lib/today";
import type { Workout } from "../src/lib/types";

let nextId = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `id${++nextId}` }));

/** Monday 28 December to Sunday 3 January, at noon, and once just after midnight. */
const WEEK = [...Array.from({ length: 7 }, (_, i) => new Date(2026, 11, 28 + i, 12)), new Date(2026, 11, 30, 1, 30)];

describe.each(WEEK.map((now) => [now.toString().slice(0, 21), now] as const))("the sample gym on %s", (_, now) => {
  const { workouts, routines, profile, days, syncQueue } = sampleGym(now);

  it("ends before today, newest first, and has nothing to upload", () => {
    const starts = workouts.map((w) => w.startedAt);
    expect(starts).toEqual([...starts].sort().reverse());
    expect(dayKey(starts[0]!) < dayKey(now)).toBe(true);
    expect(workouts.length).toBeGreaterThanOrEqual(23);
    expect(syncQueue).toEqual([]);
  });

  it("fills every week of the chart, and keeps a streak with one missed week behind it", () => {
    const weeks = weeklyTotals(workouts, 8, now);
    expect(weeks.slice(0, -1).every((w) => w.volumeKg > 0)).toBe(true);
    const met = daysThisWeek(workouts, now) >= profile.weeklyGoal;
    expect(weekStreak(workouts, profile.weeklyGoal, now)).toBe(met ? 5 : 4);
  });

  it("suggests Push 1, like the guide, and today is free", () => {
    expect(suggestToday(routines, workouts, [], now)).toMatchObject({ routine: { name: "Push 1" }, doneToday: false });
  });

  it("makes the set in the guide a new record", () => {
    expect(exerciseBests(workouts, "flat_barbell_bench")).toMatchObject({ heaviestKg: 62.5, bestSetVolumeKg: 500 });
    const set = { id: "s", type: "normal", weightKg: 65, reps: 8, seconds: null, done: true } as const;
    const today: Workout = {
      id: "today", name: "Push 1", routineId: null, startedAt: now.toISOString(), endedAt: now.toISOString(), notes: "",
      exercises: [{ id: "e", exerciseId: "flat_barbell_bench", restSeconds: 30, notes: "", sets: [set] }],
    };
    expect(workoutPRs(today, [today, ...workouts]).map((p) => p.kind)).toEqual(["heaviest", "estimated_max", "set_volume"]);
    // Records feel special only when most sets aren't one.
    const month = allPRs(workouts).filter((p) => Date.parse(p.at) > now.getTime() - 30 * 86_400_000).length;
    expect(month).toBeGreaterThan(10);
    expect(month).toBeLessThan(45);
  });

  it("has believable numbers and no day twice", () => {
    const sets = workouts.flatMap((w) => w.exercises).flatMap((e) => e.sets);
    expect(sets.every((s) => s.weightKg! > 0 && s.reps! > 0)).toBe(true);
    expect(new Set(days.map((d) => d.id)).size).toBe(days.length);
    expect(days[0]!.id).toBe(dayKey(now));
    expect(days.every((d) => d.weightKg === null || (d.weightKg > 71 && d.weightKg < 74))).toBe(true);
  });
});

describe("the guide", () => {
  const active = (done: boolean, reps = 8): Workout => ({
    id: "w", name: "Push 1", routineId: null, startedAt: "2026-12-28T12:00:00.000Z", endedAt: null, notes: "",
    exercises: [{ id: "e", exerciseId: "flat_barbell_bench", restSeconds: 30, notes: "", sets: [{ id: "s", type: "normal", weightKg: 65, reps, seconds: null, done }] }],
  });
  const at = (w: Workout | null, workouts: Workout[] = []) => ({ active: w, workouts });

  it("ticks a step only when it really happened", () => {
    expect(stepsFromChange(at(active(false)), at(null))).toEqual([]);
    expect(stepsFromChange(at(active(false, 9)), at(active(false)))).toEqual([]);
    expect(stepsFromChange(at(active(true)), at(active(false)))).toEqual(["set"]);
    expect(stepsFromChange(at(active(true, 10)), at(active(true)))).toEqual(["set", "fix"]);
    expect(stepsFromChange(at(null, [active(true)]), at(active(true)))).toEqual(["finish"]);
    // Discarded, not finished.
    expect(stepsFromChange(at(null), at(active(true)))).toEqual([]);
  });

  it("counts Progress as asking only during a workout, after a set", () => {
    expect(stepsFromPage("/progress", false, [])).toEqual(["progress"]);
    expect(stepsFromPage("/progress", true, [])).toEqual(["progress"]);
    expect(stepsFromPage("/progress", true, ["set"])).toEqual(["progress", "ask"]);
    expect(stepsFromPage("/", true, ["set"])).toEqual([]);
  });

  it("goes through the steps in order, and falls back to English", () => {
    expect(nextStep([])?.id).toBe("progress");
    expect(nextStep(["progress", "fix"])?.id).toBe("set");
    expect(nextStep(STEPS.map((s) => s.id))).toBeNull();
    expect(wordsToSay(STEPS[1]!, "ta")).toBe("Bench 65 kilo, 8 reps");
    expect(wordsToSay(STEPS[1]!, "hi")).toContain("बेंच");
    expect(wordsToSay(STEPS[0]!, null)).toBeNull();
  });
});
