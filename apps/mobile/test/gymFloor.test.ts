import { expect, it, vi } from "vitest";
import { calisthenicsRoutine } from "../src/lib/sampleRoutines";
import { EQUIPMENT_LABEL, type Equipment } from "../src/lib/equipment";
import { allExercises } from "../src/lib/exercises";
import { GUIDES } from "../src/lib/equipmentGuide";
import { MOVES } from "../src/lib/moves";
import { namesOf, STATIONS, stationOf, stationsFor, tapArea, VIEW } from "../src/lib/gymFloor";

vi.mock("../src/lib/id", () => ({ newId: () => "id" }));

it("has one place in the gym for every kind of equipment", () => {
  for (const kind of Object.keys(EQUIPMENT_LABEL) as Equipment[]) {
    expect(STATIONS.filter((s) => s.equipment.includes(kind)).length, kind).toBe(1);
  }
});

it("knows where every exercise is done", () => {
  expect(allExercises().filter((e) => stationOf(e.id) === null).map((e) => e.id)).toEqual([]);
  expect(stationOf("moon_walk")).toBeNull();
});

it("lists each piece a routine uses once", () => {
  const push = stationsFor(["flat_barbell_bench", "overhead_press", "incline_dumbbell_press", "triceps_pushdown", "moon_walk"]);
  expect(push).toEqual(["rack", "dumbbells", "cable"]);
  expect(namesOf(push)).toBe("barbells, dumbbells and cables");
  expect(namesOf(["mat"])).toBe("a mat");
  expect(namesOf([])).toBe("");
});

it("gives each piece at least 44 px to tap on a small phone, inside the drawing", () => {
  const scale = 328 / VIEW.width;
  for (const s of STATIONS) {
    const a = tapArea(s);
    expect(a.width * scale, s.id).toBeGreaterThanOrEqual(44);
    expect(a.height * scale, s.id).toBeGreaterThanOrEqual(44);
    expect(a.left, s.id).toBeGreaterThanOrEqual(0);
    expect(a.top, s.id).toBeGreaterThanOrEqual(0);
    expect(a.left + a.width, s.id).toBeLessThanOrEqual(VIEW.width);
    expect(a.top + a.height, s.id).toBeLessThanOrEqual(VIEW.height);
  }
});

it("explains every piece, with a figure using that piece", () => {
  for (const s of STATIONS) {
    const guide = GUIDES[s.id];
    expect(guide.use.length, s.id).toBeGreaterThanOrEqual(3);
    expect(guide.goodFor.length, s.id).toBeGreaterThanOrEqual(3);
    expect(MOVES[guide.demo], s.id).toBeDefined();
    expect(stationOf(guide.demo)).toBe(s.id);
  }
});

it("offers a calisthenics routine that needs only the bars and a mat", () => {
  const routine = calisthenicsRoutine();
  expect(stationsFor(routine.exercises.map((e) => e.exerciseId)).sort()).toEqual(["bars", "mat"]);
  const plank = routine.exercises.find((e) => e.exerciseId === "plank")!;
  expect(plank.sets[0]).toMatchObject({ reps: null, seconds: 30 });
});
