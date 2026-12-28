import { EXERCISES } from "@inko/shared";
import { expect, it, vi } from "vitest";
import { adding, emptyDay } from "../src/lib/dayLog";
import { changeFood, dayFromReport, foodsFrom, mealTotal, problemText, routineFrom, TOPICS } from "../src/lib/scan";

let n = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `id${n++}` }));

const dal = { name: "Dal", amount: "1 bowl", kcal_low: 150, kcal_high: 221, protein_g: 9 };

it("adds up a meal, and more or less of a food", () => {
  let foods = foodsFrom([dal, { ...dal, name: "Roti", kcal_low: 100, kcal_high: 120, protein_g: 3 }]);
  expect(mealTotal(foods)).toEqual({ low: 250, high: 340, kcal: 300, protein: 12 });
  foods = changeFood(foods, foods[1]!.id, 0.5);
  expect(foods[1]!.times).toBe(1.5);
  expect(mealTotal(foods).protein).toBe(14);
  foods = changeFood(changeFood(foods, foods[0]!.id, -0.5), foods[0]!.id, -0.5);
  expect(foods.map((f) => f.name)).toEqual(["Roti"]);
  for (let i = 0; i < 20; i++) foods = changeFood(foods, foods[0]!.id, 0.5);
  expect(foods[0]!.times).toBe(5);
});

it("adds a meal to what's written down already, within the database's limits", () => {
  const days = [{ ...emptyDay("2026-12-28"), proteinG: 90, waterMl: 500 }];
  expect(adding(days, "2026-12-28", { energyKcal: 600, proteinG: 20 })).toEqual({ energyKcal: 600, proteinG: 110 });
  expect(adding(days, "2026-12-28", { proteinG: 5000 })).toEqual({ proteinG: 1000 });
  expect(adding(days, "2026-12-27", { proteinG: 5 })).toEqual({ proteinG: 5 });
});

it("changes only what the report printed", () => {
  expect(dayFromReport({ weight_kg: 68, waist_cm: null, fat_percent: 18.4, muscle_percent: null })).toEqual({ weightKg: 68, fatPercent: 18.4 });
});

it("makes a routine to check, without the exercises it didn't recognise", () => {
  const timed = EXERCISES.find((e) => e.kind === "duration")!.id;
  const line = { said: "bench", exercise_id: "flat_barbell_bench", sets: 4, reps: 8, weight_kg: 60 };
  const { routine, unknown } = routineFrom(
    { name: "Push 2", heard: "", lines: [line, { ...line, said: "plank", exercise_id: timed, sets: null }, { ...line, said: "zercher", exercise_id: null }] },
    90,
  );
  expect(routine).toMatchObject({ name: "Push 2", exercises: [{ exerciseId: "flat_barbell_bench", restSeconds: 90 }, { exerciseId: timed }] });
  expect(routine.exercises[0]!.sets).toEqual(Array(4).fill({ type: "normal", weightKg: 60, reps: 8, seconds: null }));
  expect(routine.exercises[1]!.sets).toEqual(Array(3).fill({ type: "normal", weightKg: null, reps: null, seconds: null }));
  // Each set is its own, so changing one in the editor doesn't change the others.
  expect(routine.exercises[0]!.sets[0]).not.toBe(routine.exercises[0]!.sets[1]);
  expect(unknown).toEqual(["zercher"]);
});

it("says what to do when nothing was found, for each kind", () => {
  expect(new Set(TOPICS.map((t) => problemText("not_found", t))).size).toBe(TOPICS.length);
});
