/** What the story says, when it's offered, and that food isn't shared unless it was added. */
import { describe, expect, it } from "vitest";
import { dueRecap, makeRecap, parseRecap, RECAP_DEFAULT, recapFacts, recapWords, seen, type Log } from "../src/lib/recap";
import type { DayLog, Workout } from "../src/lib/types";

/** December 2026: the 28th is a Monday. */
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour);
const squat = (day: number, weightKg: number): Workout => ({
  id: `w${day}`, name: "Legs", routineId: null, startedAt: at(day).toISOString(), endedAt: at(day, 13).toISOString(), notes: "secret",
  exercises: [{ id: `e${day}`, exerciseId: "back_squat", restSeconds: 60, notes: "", sets: [1, 2].map((i) => ({ id: `s${day}${i}`, type: "normal", weightKg, reps: 5, seconds: null, done: true })) }],
});
const ate = (day: number, proteinG: number | null, energyKcal: number | null = null): DayLog => ({ id: `2026-12-${day}`, weightKg: 71, waistCm: null, fatPercent: null, musclePercent: null, energyKcal, proteinG, waterMl: null });
const log = (part: Partial<Log> = {}): Log => ({ workouts: [], days: [], profile: { name: "Asha", weeklyGoal: 3, unit: "kg", defaultRestSeconds: 90 }, proteinGoal: 100, ...part });
const ids = (r: ReturnType<typeof makeRecap>) => r?.scenes.map((x) => x.id);
const scene = (r: ReturnType<typeof makeRecap>, id: string) => {
  const x = r!.scenes.find((y) => y.id === id)!;
  return `${x.show(x.to)} ${x.label}`;
};

describe("the story", () => {
  const full = log({ workouts: [squat(29, 60), squat(21, 50)], days: [ate(29, 80), ate(28, 120)] });

  it("tells a day from what was written down", () => {
    const day = makeRecap("day", "2026-12-29", full, { now: at(29, 20) });
    expect(ids(day)).toEqual(["lift", "muscles", "food", "stronger", "week"]);
    expect(scene(day, "lift")).toBe("600 kg in 2 sets");
    expect(scene(day, "food")).toBe("80 g of protein. Your goal is 100 g");
    expect(scene(day, "week")).toBe("1 of 3 days 2 more to reach your goal");
    expect(day!.when).toBe("Today");
  });

  it("averages food over the days that have it, for a week", () => {
    expect(scene(makeRecap("week", "2026-12-28", full, { now: at(30) }), "food")).toBe("100 g of protein a day, on 2 days you wrote down. Your goal is 100 g");
  });

  it("says someone got stronger only if they did, and never uses later workouts", () => {
    expect(ids(makeRecap("day", "2026-12-29", log({ workouts: [squat(29, 50), squat(21, 60)] }), { now: at(29) }))).not.toContain("stronger");
    expect(ids(makeRecap("day", "2026-12-21", full, { now: at(29) }))).not.toContain("stronger");
  });

  it("has nothing to tell without a workout or food, and body weight alone isn't a story", () => {
    expect(makeRecap("day", "2026-12-27", full, { now: at(29) })).toBeNull();
    expect(makeRecap("day", "2026-12-29", log({ days: [ate(29, null)] }), { now: at(29) })).toBeNull();
    expect(ids(makeRecap("day", "2026-12-29", log({ days: [ate(29, null, 1800)] }), { now: at(29) }))).toEqual(["food"]);
  });

  it("shares no food, notes or body weight unless food was added", () => {
    const said = (food: boolean) => {
      const r = makeRecap("day", "2026-12-29", full, { food, now: at(29) })!;
      return JSON.stringify(recapFacts(r, full.workouts)) + recapWords(r);
    };
    expect(said(false)).not.toMatch(/protein|secret|71|eaten|Food/);
    expect(said(true)).toMatch(/80 g/);
  });
});

describe("when it's offered", () => {
  const all = { ...RECAP_DEFAULT, daily: true };
  const trained = log({ workouts: [squat(29, 60)] });

  it("comes in the evening, once", () => {
    expect(dueRecap(all, trained, at(29, 19))).toBeNull();
    expect(dueRecap(all, trained, at(29, 20))).toEqual({ of: "day", key: "2026-12-29" });
    expect(dueRecap(all, trained, new Date(2026, 11, 30, 1))).toEqual({ of: "day", key: "2026-12-29" });
    expect(dueRecap(seen(all, "day", "2026-12-29"), trained, at(29, 21))).toBeNull();
  });

  it("offers the week on Sunday evening, and on Monday if it was missed", () => {
    expect(dueRecap(RECAP_DEFAULT, trained, new Date(2027, 0, 3, 20))).toEqual({ of: "week", key: "2026-12-28" });
    expect(dueRecap(RECAP_DEFAULT, trained, new Date(2027, 0, 4, 9))).toEqual({ of: "week", key: "2026-12-28" });
    expect(dueRecap(RECAP_DEFAULT, trained, new Date(2027, 0, 5, 9))).toBeNull();
    expect(dueRecap({ ...RECAP_DEFAULT, weekly: false }, trained, new Date(2027, 0, 3, 20))).toBeNull();
  });

  it("stays quiet when there is nothing to tell", () => expect(dueRecap(all, log(), at(29, 21))).toBeNull());

  it("survives being saved, and ignores anything broken", () => {
    expect(parseRecap(JSON.stringify(all))).toEqual(all);
    expect(parseRecap("{")).toEqual(RECAP_DEFAULT);
    expect(parseRecap('{"daily":"yes","time":60}')).toEqual(RECAP_DEFAULT);
  });
});
