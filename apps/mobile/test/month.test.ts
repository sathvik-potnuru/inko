import { describe, expect, it } from "vitest";
import { monthOf } from "../src/lib/stats";
import type { Workout } from "../src/lib/types";

const workout = (date: Date, name: string, sets: number): Workout => ({
  id: `${name}${date.getTime()}`, name, routineId: null, startedAt: date.toISOString(), endedAt: date.toISOString(), notes: "",
  exercises: [{ id: "e", exerciseId: "back_squat", restSeconds: 60, notes: "", sets: Array.from({ length: sets }, (_, i) => ({ id: `${i}`, type: "normal" as const, weightKg: 10, reps: 10, seconds: null, done: true })) }],
});

describe("a month in the calendar", () => {
  // December 2026 starts on a Tuesday.
  const month = monthOf([workout(new Date(2026, 10, 30, 12), "Push", 9), workout(new Date(2026, 11, 2, 12), "Pull", 2), workout(new Date(2026, 11, 2, 18), "Core", 1), workout(new Date(2026, 11, 11, 1), "Late", 1)], 2026, 11);

  it("starts on Monday and leaves other months' days empty", () => {
    expect(month.weeks).toHaveLength(5);
    expect(month.weeks[0]!.days[0]).toBeNull();
    expect(month.weeks[0]!.days[1]!.key).toBe("2026-12-01");
    expect(month.weeks[4]!.days.map((d) => d?.key.slice(8))).toEqual(["28", "29", "30", "31", undefined, undefined, undefined]);
  });

  it("joins a day's workouts, and counts one after midnight for the day before", () => {
    expect(month.weeks[0]!.days[2]).toEqual({ key: "2026-12-02", names: ["Pull", "Core"], sets: 3, muscles: [{ muscle: "legs", sets: 3 }] });
    expect(month.weeks[1]!.days[3]!.names).toEqual(["Late"]);
  });

  it("counts a whole week for the goal but only this month for the totals", () => {
    expect(month.weeks[0]!.trained).toBe(2);
    expect(month).toMatchObject({ trained: 2, muscles: [{ muscle: "legs", sets: 4 }], volumeKg: 400 });
  });
});
