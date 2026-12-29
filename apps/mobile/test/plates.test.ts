/** The plates drawn beside a set must be the ones to really put on the bar. */
import { describe, expect, it, vi } from "vitest";
import { mostlyFor, platesFor, routinePaint, WEEK_PAINT } from "../src/lib/plates";
import { calisthenicsRoutine, sampleRoutines } from "../src/lib/sampleRoutines";

vi.mock("../src/lib/id", () => ({ newId: () => crypto.randomUUID() }));

const side = (weight: number | null, unit: "kg" | "lb" = "kg", id = "back_squat") => platesFor(id, weight, unit)?.side.map((p) => p.weight) ?? null;

describe("plates on the bar", () => {
  it("adds up to the weight, bar included", () => {
    for (let kg = 20; kg <= 300; kg += 2.5) expect(20 + 2 * side(kg)!.reduce((a, b) => a + b, 0), `${kg} kg`).toBeCloseTo(kg);
    for (let lb = 45; lb <= 600; lb += 5) expect(45 + 2 * side(lb, "lb")!.reduce((a, b) => a + b, 0), `${lb} lb`).toBeCloseTo(lb);
  });

  it("uses the heaviest plates first", () => {
    expect(side(62.5)).toEqual([20, 1.25]);
    expect(side(100)).toEqual([25, 15]);
    expect(side(225, "lb")).toEqual([45, 45]);
    expect(side(20)).toEqual([]);
  });

  it("shows nothing rather than nearly the right plates", () => {
    for (const kg of [null, 10, 61, 1000]) expect(side(kg)).toBeNull();
  });

  it("is only for exercises with a 20 kg bar", () => {
    expect(side(60, "kg", "dumbbell_row")).toBeNull();
    expect(side(60, "kg", "leg_press")).toBeNull();
    expect(side(60, "kg", "trap_bar_deadlift")).toBeNull();
  });
});

describe("paint", () => {
  it("is the main muscle's for a routine, and its own for the whole body", () => {
    expect(sampleRoutines().map(routinePaint)).toEqual(["chest", "back", "legs"]);
    expect(routinePaint(calisthenicsRoutine())).toBe("full");
    expect(mostlyFor([])).toBeNull();
  });

  it("differs for every day of the week's bar", () => {
    expect(new Set(WEEK_PAINT).size).toBe(7);
  });
});
