import { expect, it } from "vitest";
import { searchExercises } from "../src/lib/exercises";

const ids = (q: string) => searchExercises(q, null).map((e) => e.id);

it.each([
  ["pull ups", "pull_up"],
  ["push up", "push_up"],
  ["pushups", "push_up"],
  ["lat pull down", "lat_pulldown"],
  ["lat pull-downs", "lat_pulldown"],
  ["benchpress", "flat_barbell_bench"],
  ["bench press", "flat_barbell_bench"],
  ["bench", "flat_barbell_bench"],
  ["squats", "back_squat"],
  ["tricep pushdown", "triceps_pushdown"],
  ["crunches", "crunch"],
  ["OHP", "overhead_press"],
  ["farmers walk", "farmers_walk"],
  ["running", "treadmill"],
  ["cycle", "cycling"],
])("finds %s first", (typed, id) => {
  expect(ids(typed)[0]).toBe(id);
});

it("ignores the order of the words", () => {
  expect(ids("press incline")).toContain("incline_dumbbell_press");
});

it("finds a whole muscle group by its everyday name", () => {
  expect(ids("abs")).toEqual(expect.arrayContaining(["plank", "crunch", "leg_raise", "ab_wheel"]));
  expect(ids("abs")).not.toContain("hip_abduction");
  expect(ids("cardio")).toEqual(["treadmill", "cycling"]);
});

it("forgives a spelling mistake, but only when nothing is spelled that way", () => {
  expect(ids("dumbell")).toContain("dumbbell_row");
  expect(ids("leg extention")[0]).toBe("leg_extension");
  expect(ids("benhc")).toContain("flat_barbell_bench");
  expect(ids("tredmill")).toEqual(["treadmill"]);
  // "shrug" is one letter from nothing else, and "row" never becomes "low".
  expect(ids("shrug")).toEqual(["shrug"]);
  expect(ids("rwo")).toEqual([]);
});

it("keeps the muscle filter and shows everything for an empty search", () => {
  expect(searchExercises("press", "legs").every((e) => e.muscleGroup === "legs")).toBe(true);
  expect(ids("  ").length).toBeGreaterThan(100);
  expect(ids("zumba")).toEqual([]);
  expect(ids("???")).toEqual([]);
});
