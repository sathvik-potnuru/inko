import { expect, it, vi } from "vitest";
import { postLink, shareFacts, shareText } from "../src/lib/shareWorkout";
import type { Workout, WorkoutSet } from "../src/lib/types";

vi.mock("../src/lib/id", () => ({ newId: () => "id" }));

const set = (patch: Partial<WorkoutSet>): WorkoutSet => ({ id: "s", type: "normal", weightKg: null, reps: null, seconds: null, done: true, ...patch });
const workout = (exercises: [string, WorkoutSet[]][]): Workout => ({
  id: "w", name: "Push 1", routineId: null, startedAt: "2026-12-28T10:00:00.000Z", endedAt: "2026-12-28T10:52:00.000Z", notes: "My knee hurts",
  exercises: exercises.map(([exerciseId, sets], i) => ({ id: `e${i}`, exerciseId, restSeconds: 30, notes: "private", sets })),
});
const bench = workout([["flat_barbell_bench", [set({ weightKg: 60, reps: 8 }), set({ weightKg: 70, reps: 5 }), set({ weightKg: 90, reps: 1, done: false })]]]);

it("shares the numbers after the person's own words", () => {
  const text = shareText(bench, [bench], "kg", "  Felt strong ");
  expect(text).toMatch(/^Felt strong\n\nPush 1: 2 sets, 830 kg lifted, 52m/);
  expect(text).toContain("https://inko-gym.pages.dev");
});

it("never shares notes", () => {
  expect(shareText(bench, [bench], "kg", "") + JSON.stringify(shareFacts(bench, [bench], "kg"))).not.toMatch(/knee|private/);
});

it("shows each exercise's heaviest finished set, in the person's unit", () => {
  expect(shareFacts(bench, [bench], "kg").exercises).toEqual([{ name: "Flat barbell bench", best: "70 kg × 5" }]);
  expect(shareFacts(bench, [bench], "lb").exercises[0]!.best).toMatch(/lb × 5$/);
});

it("leads with the sets when nothing was lifted", () => {
  const pullUps = workout([["pull_up", [set({ reps: 10 })]]]);
  expect(shareFacts(pullUps, [pullUps], "kg").main).toEqual({ value: "1", label: "set" });
  expect(shareText(pullUps, [pullUps], "kg", "")).not.toContain("lifted");
});

it("says how many exercises didn't fit on the picture", () => {
  const long = workout(Array.from({ length: 7 }, () => ["flat_barbell_bench", [set({ weightKg: 60, reps: 8 })]]));
  expect(shareFacts(long, [long], "kg")).toMatchObject({ more: 2, exercises: { length: 5 } });
});

it("keeps signs and Indian letters whole in links", () => {
  const words = "बढ़िया & 60 kg × 8\n#gym";
  for (const site of ["whatsapp", "x"] as const) expect(new URL(postLink(site, words)).searchParams.get("text")).toBe(words);
});
