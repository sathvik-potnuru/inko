import type { CommandContext } from "@inko/shared";
import { describe, expect, it, vi } from "vitest";
import { EMPTY_CONTEXT } from "../src/sarvam/llm";
import { mayBeWrongExercise } from "../src/sarvam/wrongExercise";
import { understand } from "../src/understand";

const FLAT = "flat_barbell_bench";
const AFTER_BENCH: CommandContext = { ...EMPTY_CONTEXT, today: [{ exercise_id: FLAT, sets: 1 }], last_command: { exercise_id: FLAT, sets_added: 1 } };
const ASKED: CommandContext = { ...AFTER_BENCH, inko_just_asked: "exercise" };
const WHICH = { actions: [], question: "which_exercise", hint: "exercise" };

type Answer = { exercise_was_wrong: boolean; right_exercise: string; reps?: number; weight?: number };
/** Sarvam, answering the small question and, for numbers, the usual one. A missing answer is a broken one. */
function sarvam(correction: Answer | null, usual?: [string, object]) {
  return vi.fn<typeof fetch>(async (_url, init) => {
    const small = (init!.body as string).includes('"name":"correction"');
    const [name, args] = small ? ["correction", correction && { reps: null, weight: null, unit: null, ...correction }] : (usual ?? ["ask_user", { reason: "unclear" }]);
    return Response.json({ choices: [{ message: { tool_calls: args ? [{ function: { name, arguments: JSON.stringify(args) } }] : [] } }] });
  });
}
const run = (said: string, context: CommandContext, fetchFn: typeof fetch) => understand(said, context, { apiKey: "test-key", fetchFn });
const moved = (exercise_id: string, patch: object = {}) => ({
  actions: [{ type: "fix_last", which: "all", exercise_id, sets: null, reps: null, weight_kg: null, ...patch }],
  question: null,
});
const incline: Answer = { exercise_was_wrong: true, right_exercise: "incline_barbell_bench" };

describe("which sentences are worth the small question", () => {
  it.each([
    "No, incline bench", "ये नहीं", "हे नाही, बदला", "ఇది కాదు", "இது இல்ல", "ಇದು ಅಲ್ಲ", "ഇത് അല്ല", "এটা না", "આ નહીં", "ਇਹ ਨਹੀਂ", "ଏହା ନୁହେଁ",
    "No, incline bench, 50 kilo", "Not bench, incline bench",
  ])("is: %s", (said) => expect(mayBeWrongExercise(said, false)).toBe(true));

  it.each(["Bench 60 kilo, 8 reps", "65 kilo tha", "Squat 80 kilo, sorry, 85", "Squat, sorry, leg press 150 kilo", "15 kilos, no, 20"])(
    "isn't: %s",
    (said) => expect(mayBeWrongExercise(said, false)).toBe(false),
  );
});

it("changes the exercise and keeps the numbers", async () => {
  const fetchFn = sarvam(incline);
  expect(await run("ये नहीं, इंक्लाइन बेंच", AFTER_BENCH, fetchFn)).toEqual(moved("incline_barbell_bench"));
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

it("changes a number too, but only one that was said", async () => {
  expect(await run("No, incline bench, 50 kilo", AFTER_BENCH, sarvam({ ...incline, weight: 50, reps: 9 }))).toEqual(moved("incline_barbell_bench", { weight_kg: 50 }));
});

it.each([
  ["no name was said", "Not this exercise", "not_said"],
  ["the name isn't one we know", "No, that machine", "unclear"],
  ["it picks the one that was rejected", "ఇది కాదు", FLAT],
  ["it picks one that doesn't match the name", "No, incline bench", "back_squat"],
])("asks which exercise when %s", async (_why, said, right_exercise) => {
  expect(await run(said, AFTER_BENCH, sarvam({ exercise_was_wrong: true, right_exercise }))).toEqual(WHICH);
});

it("takes a name alone as the answer once Inko asked", async () => {
  expect(await run("Incline bench", ASKED, sarvam(incline))).toEqual(moved("incline_barbell_bench"));
});

it("reads a number correction as before", async () => {
  const fix: [string, object] = ["fix_last", { which: "all", exercise_id: null, sets: null, reps: 10, weight: null, unit: null }];
  const same = { actions: [{ type: "fix_last", reps: 10 }], question: null };
  expect(await run("No, 10 reps", AFTER_BENCH, sarvam({ exercise_was_wrong: false, right_exercise: "not_said" }, fix))).toMatchObject(same);
  // Also when the small question gets no usable answer.
  expect(await run("No, 10 reps", AFTER_BENCH, sarvam(null, fix))).toMatchObject(same);
});

it("never asks when nothing was said by voice yet", async () => {
  const fetchFn = sarvam(incline);
  await run("No, incline bench", EMPTY_CONTEXT, fetchFn);
  expect(fetchFn.mock.calls.every(([, init]) => !(init!.body as string).includes('"name":"correction"'))).toBe(true);
});
