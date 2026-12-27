import { beforeEach, describe, expect, it, vi } from "vitest";
import { equipmentOf } from "../src/lib/equipment";
import { exerciseById, exerciseKind, nameProblem, parseCustomExercises, searchExercises } from "../src/lib/exercises";
import { joinData } from "../src/lib/download";
import { voiceContext } from "../src/lib/voice";
import { INITIAL, useStore } from "../src/store";

let nextId = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `id${++nextId}` }));

const store = () => useStore.getState();
const make = (name = "Farmer's walk") => store().saveCustomExercise({ name, muscleGroup: "back", kind: "duration", equipment: "dumbbell" });

beforeEach(() => store().resetAll());

describe("custom exercises", () => {
  it("can be found, looked up and searched like built-in ones", () => {
    const id = make();
    expect(exerciseById(id).name).toBe("Farmer's walk");
    expect(exerciseKind(id)).toBe("duration");
    expect(equipmentOf(id)).toBe("dumbbell");
    expect(searchExercises("farmer", null).map((e) => e.id)).toEqual([id]);
  });

  it("keeps its name in old workouts after it's removed", () => {
    const id = make();
    store().removeCustomExercise(id);
    expect(searchExercises("farmer", null)).toEqual([]);
    expect(exerciseById(id).name).toBe("Farmer's walk");
    expect(nameProblem("Farmer's walk")).toBeNull();
  });

  it("refuses an empty name or one already in the list", () => {
    const id = make();
    expect(nameProblem("  ")).toBeTruthy();
    expect(nameProblem("deadlift")).toBeTruthy();
    expect(nameProblem("farmer's WALK")).toBeTruthy();
    expect(nameProblem("Farmer's walk", id)).toBeNull();
  });

  it("is queued for Supabase with the profile", () => {
    make();
    expect(store().syncQueue).toEqual([{ kind: "profile" }]);
  });

  it("leaves out malformed saved ones", () => {
    const good = { id: "custom_1", name: "Sled push", muscleGroup: "legs", kind: "duration", equipment: "leg_machine" };
    expect(parseCustomExercises(JSON.stringify([good, { ...good, id: "deadlift" }, { ...good, equipment: "toString" }, null]))).toEqual([good]);
    expect(parseCustomExercises("{oops")).toEqual([]);
    expect(parseCustomExercises(undefined)).toEqual([]);
  });

  it("isn't sent to the voice server, which would refuse it", () => {
    const id = make();
    store().startWorkout();
    store().addExercises([id, "deadlift"]);
    for (const e of store().active!.exercises) {
      store().updateSet(e.id, e.sets[0]!.id, { reps: 5, seconds: 30, weightKg: 50, done: true });
    }
    expect(voiceContext(store().active!, []).today).toEqual([{ exercise_id: "deadlift", sets: 1 }]);
  });

  it("joins the phone's exercises with the account's", () => {
    const id = make();
    const cloud = {
      profile: { ...INITIAL.profile, name: "Asha" },
      routines: [],
      workouts: [],
      customExercises: parseCustomExercises([{ id: "custom_1", name: "Sled push", muscleGroup: "legs", kind: "duration", equipment: "leg_machine" }]),
    };
    const joined = joinData(cloud, store(), true, "a@example.com");
    expect(joined.customExercises.map((e) => e.id)).toEqual([id, "custom_1"]);
    expect(joined.syncQueue).toContainEqual({ kind: "profile" });
    expect(joinData(cloud, store(), false, "a@example.com").customExercises.map((e) => e.id)).toEqual(["custom_1"]);
  });
});
