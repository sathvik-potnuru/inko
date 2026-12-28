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

it("changes the number when 105B says the exercise was wrong, but none was mentioned", async () => {
  const fix: [string, object] = ["fix_last", { which: "all", exercise_id: null, sets: null, reps: null, weight: 65, unit: "kg" }];
  const wrong: Answer = { exercise_was_wrong: true, right_exercise: "not_said" };
  expect(await run("galat, 65 kilo tha", AFTER_BENCH, sarvam(wrong, fix))).toMatchObject({ actions: [{ type: "fix_last", exercise_id: null, weight_kg: 65 }], question: null });
  // 105B sometimes says "unclear" or guesses an exercise here. The sentence has no room for one.
  for (const right_exercise of ["unclear", "back_squat"]) {
    for (const said of ["गलत, 65 किलो था", "No, it was 65 kilo"]) {
      const answer = await run(said, AFTER_BENCH, sarvam({ exercise_was_wrong: true, right_exercise }, fix));
      expect(answer).toMatchObject({ actions: [{ type: "fix_last", exercise_id: null, weight_kg: 65 }] });
    }
  }
  // A name we don't know still gets the question.
  expect(await run("No, sled drag, 65 kilo", AFTER_BENCH, sarvam({ ...wrong, right_exercise: "unclear" }, fix))).toEqual(WHICH);
  expect(await run("Not this exercise, 65 kilo", AFTER_BENCH, sarvam(wrong, fix))).toEqual(WHICH);
});

it.each(["नहीं नहीं, इसको हटाओ", "No, remove it", "nahi, hata do", "కాదు, తీసెయ్యి", "இல்ல, நீக்கு", "না, মুছে দাও"])("removes the set: %s", async (said) => {
  for (const right_exercise of ["not_said", "unclear", FLAT]) {
    const fetchFn = sarvam({ exercise_was_wrong: true, right_exercise }, ["undo_last", {}]);
    expect(await run(said, AFTER_BENCH, fetchFn)).toEqual({ actions: [{ type: "undo_last" }], question: null });
  }
});

it("still moves the set when a right exercise is named beside 'remove'", async () => {
  expect(await run("No, remove that, incline bench", AFTER_BENCH, sarvam(incline, ["undo_last", {}]))).toEqual(moved("incline_barbell_bench"));
});

it("never asks when nothing was said by voice yet", async () => {
  const fetchFn = sarvam(incline);
  await run("No, incline bench", EMPTY_CONTEXT, fetchFn);
  expect(fetchFn.mock.calls.every(([, init]) => !(init!.body as string).includes('"name":"correction"'))).toBe(true);
});

// Voice can't save time yet, so a set must never be moved to cardio.
it("doesn't offer cardio", async () => {
  const sent = sarvam(incline);
  await run("No, incline bench", AFTER_BENCH, sent);
  const body = sent.mock.calls.map(([, init]) => init!.body).join();
  expect(body).toContain("incline_barbell_bench");
  expect(body).not.toContain("treadmill");
});
