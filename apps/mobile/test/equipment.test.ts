import { EXERCISES } from "@inko/shared";
import { expect, it } from "vitest";
import { equipmentOf } from "../src/lib/equipment";

it("knows the equipment for every exercise", () => {
  expect(EXERCISES.filter((e) => equipmentOf(e.id) === null).map((e) => e.id)).toEqual([]);
});

it("has nothing for an unknown exercise", () => {
  expect(equipmentOf("moon_walk")).toBeNull();
});
