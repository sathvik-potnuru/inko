import { expect, it, vi } from "vitest";
import { suggestToday } from "../src/lib/today";
import type { Routine, Workout } from "../src/lib/types";

vi.mock("../src/lib/id", () => ({ newId: () => "id" }));

const NOW = new Date("2026-12-28T12:00:00");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
const set = { type: "normal", weightKg: null, reps: 8, seconds: null } as const;
const routine = (id: string, ...exercises: string[]): Routine => ({
  id, name: id, notes: "", createdAt: daysAgo(90),
  exercises: exercises.map((exerciseId, i) => ({ id: `${id}${i}`, exerciseId, restSeconds: 30, notes: "", sets: [set, set, set] })),
});
const did = (r: Routine, days: number, done = true): Workout => ({
  id: `${r.id}-${days}`, name: r.name, routineId: r.id, startedAt: daysAgo(days), endedAt: daysAgo(days), notes: "",
  exercises: r.exercises.map((e) => ({ ...e, sets: e.sets.map((s, i) => ({ ...s, id: `${e.id}s${i}`, done })) })),
});
const PUSH = routine("Push", "flat_barbell_bench", "overhead_press");
const PULL = routine("Pull", "barbell_row", "lat_pulldown");
const LEGS = routine("Legs", "leg_press", "leg_extension");
const ALL = [PUSH, PULL, LEGS];

it("picks the routine whose muscles rested longest, and says why", () => {
  expect(suggestToday(ALL, [did(PUSH, 1), did(PULL, 2), did(LEGS, 9)], [], NOW)).toMatchObject({
    routine: { id: "Legs" }, reason: "You last trained legs 9 days ago.", leftOut: [], doneToday: false,
  });
});

it("puts a muscle that was never trained first", () => {
  expect(suggestToday(ALL, [did(PUSH, 9), did(LEGS, 9)], [], NOW)).toMatchObject({ routine: { id: "Pull" }, reason: "You haven't trained back yet." });
});

it("gives new people their first routine, and nothing without routines", () => {
  expect(suggestToday(ALL, [], [], NOW)).toMatchObject({ routine: { id: "Push" }, reason: "A good one to start with." });
  expect(suggestToday([], [], [], NOW)).toBeNull();
  expect(suggestToday([routine("Empty")], [], [], NOW)).toBeNull();
});

it("leaves out exercises that load an injury, and says so", () => {
  const legs = routine("Legs", "leg_press", "leg_curl", "calf_raise");
  const it = suggestToday([legs], [], ["knee"], NOW)!;
  expect(it.leftOut).toContain("leg_press");
  expect(it.reason).toMatch(/Without .*Leg press.*easy on your knee/);
});

it("never suggests a routine that only loads the injury", () => {
  expect(suggestToday([PUSH], [], ["shoulder"], NOW)).toBeNull();
});

it("knows when today is already done, and ignores exercises that were skipped", () => {
  expect(suggestToday(ALL, [did(PUSH, 0), did(PULL, 1), did(LEGS, 2)], [], NOW)).toMatchObject({ routine: { id: "Legs" }, doneToday: true });
  expect(suggestToday(ALL, [did(PUSH, 1), did(PULL, 1), did(LEGS, 1, false)], [], NOW)).toMatchObject({ routine: { id: "Legs" }, reason: "You haven't trained legs yet." });
});
