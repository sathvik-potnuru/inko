import { expect, it } from "vitest";
import { pageAfterSet, unfinishedFrom } from "../src/lib/workoutPage";

/** "x" is a done set and "-" one still to do. */
const row = (id: string, sets: string) => ({ id, sets: [...sets].map((s) => ({ done: s === "x" })) });

it("stays on the exercise while it has sets left", () => {
  expect(pageAfterSet([row("bench", "x-"), row("row", "-")], 0, false)).toBe("bench");
});

it("moves on to the next planned exercise, also one that was skipped", () => {
  expect(pageAfterSet([row("bench", "xx"), row("row", "-")], 0, false)).toBe("row");
  expect(pageAfterSet([row("bench", "--"), row("row", "x")], 1, false)).toBe("bench");
});

it("stays when nothing else is planned", () => {
  expect(pageAfterSet([row("squat", "x"), row("bench", "x")], 0, false)).toBe("squat");
});

it("doesn't go back to an exercise with a set left over", () => {
  expect(pageAfterSet([row("bench", "xxxxxx-"), row("face_pull", "xx"), row("fly", "x")], 1, true)).toBe("face_pull");
  expect(pageAfterSet([row("bench", "xxxxxx-"), row("face_pull", "xx")], 1, false)).toBe("face_pull");
});

it("stays on an exercise that wasn't in the routine", () => {
  expect(pageAfterSet([row("bench", "--"), row("fly", "x")], 1, true)).toBe("fly");
});

it("finds nothing to do in an empty or finished workout", () => {
  expect(unfinishedFrom([])).toBeNull();
  expect(unfinishedFrom([row("bench", "x")])).toBeNull();
});
