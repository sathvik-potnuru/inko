import { describe, expect, it } from "vitest";
import { checkActions } from "../src/actions/check";
import type { RawAction } from "../src/actions/tools";
import { withoutSetNumber } from "../src/actions/units";

type Numbers = [reps: number | null, weight: number | null];
const log = (...groups: Numbers[]): RawAction => ({
  type: "log_sets",
  exercise_id: "incline_dumbbell_press",
  mode: "add",
  groups: groups.map(([reps, weight]) => ({ sets: 1, reps, weight, unit: null })),
});
const fix = (reps: number | null, weight: number | null): RawAction => ({
  type: "fix_last", which: "all", exercise_id: null, sets: null, reps, weight, unit: null,
});

/** What would be saved, as [reps, weight] pairs, or the question. */
function saved(raw: RawAction, sentence: string, options?: Parameters<typeof checkActions>[3]) {
  const { actions, question } = checkActions([raw], sentence, "incline_dumbbell_press", options);
  const [action] = actions;
  if (question !== null) return question;
  if (action?.type === "log_sets") return action.groups.map((g) => [g.reps, g.weight_kg]);
  return action?.type === "fix_last" ? [[action.reps, action.weight_kg]] : action;
}

describe("how many sets", () => {
  const sets = (raw: RawAction, sentence: string) => {
    const [action] = checkActions([raw], sentence, null).actions;
    return action?.type === "log_sets" ? action.groups.map((g) => [g.sets, g.reps, g.weight_kg]) : null;
  };
  const wrong: RawAction = {
    type: "log_sets", exercise_id: "lateral_raise", mode: "add",
    groups: [{ sets: 3, reps: null, weight: 10, unit: "kg" }, { sets: 1, reps: null, weight: 12, unit: "kg" }],
  };
  it.each([
    ["3 sets of 10, 12 kilo", [[3, 10, 12]]],
    ["12 kilo, 3 sets of 10", [[3, 10, 12]]],
    ["3 sets of 10 with 12 kg", [[3, 10, 12]]],
    ["three sets of ten, 12 kilo", [[3, 10, 12]]],
    ["3 sets 10 reps 12 kilo", [[3, 10, 12]]],
    ["3 सेट 10 रेप्स 12 किलो", [[3, 10, 12]]],
    ["3 sets of 10", [[3, 10, null]]],
  ])("reads %s", (sentence, expected) => expect(sets(wrong, sentence)).toEqual(expected));

  it("joins '3 sets' and '10 reps' when they came back as two calls", () => {
    const call = (exercise_id: string, count: number, reps: number | null): RawAction => ({
      type: "log_sets", exercise_id, mode: "add", groups: [{ sets: count, reps, weight: null, unit: null }],
    });
    const all = (raw: RawAction[], sentence: string) => checkActions(raw, sentence, null).actions;
    const group = { sets: 3, reps: 10, weight_kg: null };
    expect(all([call("lateral_raise", 3, null), call("lateral_raise", 1, 10)], "3 sets of 10")).toMatchObject([{ groups: [group] }]);
    // Two exercises, or two numbers of reps, stay apart.
    expect(all([call("lateral_raise", 3, 10), call("back_squat", 3, 10)], "raises and squats, 3 sets of 10")).toHaveLength(2);
    expect(all([call("lateral_raise", 1, 10), call("lateral_raise", 1, 8)], "10 reps, 8 reps")).toHaveLength(2);
  });

  it("leaves a weight after 'sets of' alone", () => {
    const right: RawAction = { ...wrong, groups: [{ sets: 3, reps: 8, weight: 60, unit: "kg" }] };
    expect(sets(right, "3 sets of 60 kilo, 8 reps")).toEqual([[3, 8, 60]]);
  });
});

describe("weight and reps go where the person said", () => {
  it.each<[string, RawAction, unknown]>([
    ["12 kilos, 8 reps", log([12, 8]), [[8, 12]]],
    ["12 kilos, 8 reps", log([12, null], [8, null]), [[8, 12]]],
    ["8 reps, 12 kg", log([12, 8]), [[8, 12]]],
    ["12.5kg 8 reps", log([8, 12.5]), [[8, 12.5]]],
    ["१२ किलो, ८ reps", log([12, 8]), [[8, 12]]],
    ["12 kilos 8 reps 3 sets", log([12, 8]), [[8, 12]]],
    ["12 kilos", log([12, null]), [[null, 12]]],
    ["8 reps", log([null, 8]), [[8, null]]],
    ["No, 12 kilos", fix(12, null), [[null, 12]]],
    // Nothing says which is which, so the model's answer stands.
    ["12, 8", log([8, 12]), [[8, 12]]],
    ["kilo 60 reps 10", log([10, 60]), [[10, 60]]],
    ["sixty two kilo 8 reps", log([8, 62]), [[8, 62]]],
    ["twelve and a half kilo 10 reps", log([10, 12.5]), [[10, 12.5]]],
    ["62 point 5 kilo, 5 reps", log([5, 62.5]), [[5, 62.5]]],
    ["10 kilo 10 reps", log([10, 10]), [[10, 10]]],
    ["60 kilo, 10, 8, 6", log([10, 60], [8, 60], [6, 60]), [[10, 60], [8, 60], [6, 60]]],
    // Two weights and one number of reps: it can't tell what the 12 was for.
    ["12 kilo, 14 kilo, 8 reps", log([12, 14]), "check_number"],
  ])("%s", (sentence, raw, expected) => expect(saved(raw, sentence)).toEqual(expected));

  it("puts a bare number where Inko asked for it", () => {
    expect(saved(fix(12, null), "12", { asked: "weight" })).toEqual([[null, 12]]);
    expect(saved(fix(null, 8), "8", { asked: "reps" })).toEqual([[8, null]]);
    expect(saved(fix(10, null), "10 reps", { asked: "weight" })).toEqual([[10, null]]);
    expect(saved(fix(null, 12), "12 kilo", { asked: "reps" })).toEqual([[null, 12]]);
  });

  it("reads a weight with no unit in the person's own unit", () => {
    expect(saved(fix(null, 135), "135", { asked: "weight", unit: "lb" })).toEqual([[null, 61.23]]);
    expect(saved(log([8, 60]), "60 kilo 8 reps", { unit: "lb" })).toEqual([[8, 60]]);
  });
});

describe("a set's own number", () => {
  it.each([
    ["12 kilos, 8 reps, set 2", 1, "12 kilos, 8 reps"],
    ["Set 2, 12 kilos, 8 reps", 1, "12 kilos, 8 reps"],
    ["12 kilos 8 reps set number three.", 2, "12 kilos 8 reps."],
    // These may be counts, so they stay.
    ["12 kilos, 8 reps, set 3", 1, "12 kilos, 8 reps, set 3"],
    ["12 kilos, 8 reps, set 2", 0, "12 kilos, 8 reps, set 2"],
    ["12 kilo 3 set 10 reps", 9, "12 kilo 3 set 10 reps"],
    ["12 kilo set 2 reps 10", 1, "12 kilo set 2 reps 10"],
    ["2 sets, 12 kilo", 1, "2 sets, 12 kilo"],
  ])("%s, after %s sets", (sentence, done, expected) => expect(withoutSetNumber(sentence, done)).toBe(expected));
});

it.each([
  ["second set 60 kilo, 8 reps", 1, "60 kilo, 8 reps"],
  ["60 kilo, 8 reps, second set.", 1, "60 kilo, 8 reps."],
  ["दूसरा सेट 60 किलो 8 रेप्स", 1, "60 किलो 8 रेप्स"],
  ["రెండో సెట్ 60 కిలోలు", 1, "60 కిలోలు"],
  // Not the next set, so it may mean something else.
  ["second set 60 kilo", 2, "second set 60 kilo"],
])("leaves out which set it is: %s with %i done", (said, done, left) => expect(withoutSetNumber(said, done)).toBe(left));
