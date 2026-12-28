import type { CommandContext } from "@inko/shared";
import { expect, it, vi } from "vitest";
import { EMPTY_CONTEXT } from "../src/sarvam/llm";
import { understand } from "../src/understand";

const PRESS = "incline_dumbbell_press";
const one = (exercise_id: string, reps: number | null, weight: number | null) =>
  ["log_sets", { exercise_id, mode: "add", groups: [{ sets: 1, reps, weight, unit: null }] }] as const;
const change = (reps: number | null, weight: number | null) =>
  ["fix_last", { which: "all", exercise_id: null, sets: null, reps, weight, unit: null }] as const;

/** 105B, giving these answers in order. */
function sarvam(...answers: Array<readonly [string, object]>) {
  return vi.fn<typeof fetch>(async () => {
    const [name, args] = answers.shift()!;
    return Response.json({ choices: [{ message: { tool_calls: [{ function: { name, arguments: JSON.stringify(args) } }] } }] });
  });
}
const context = (patch: Partial<CommandContext>): CommandContext => ({ ...EMPTY_CONTEXT, ...patch });
const doneOne = { today: [{ exercise_id: PRESS, sets: 1 }], last_command: { exercise_id: PRESS, sets_added: 1 } };
/** What 105B was told, the given time it was asked. */
const told = (fetchFn: ReturnType<typeof sarvam>, call = 0) => JSON.parse(fetchFn.mock.calls[call]![1]!.body as string).messages[1].content as string;
const run = (said: string, patch: Partial<CommandContext>, fetchFn: typeof fetch) => understand(said, context(patch), { apiKey: "test-key", fetchFn });
const set = (exercise_id: string, reps: number, weight_kg: number | null) => ({
  question: null,
  actions: [{ type: "log_sets", exercise_id, mode: "add", groups: [{ sets: 1, reps, weight_kg }] }],
});

it("tells 105B which exercise is open, and leaves out what only our code needs", async () => {
  const fetchFn = sarvam(one(PRESS, 8, 12));
  expect(await run("12 kilos, 8 reps", { current_exercise: PRESS }, fetchFn)).toEqual(set(PRESS, 8, 12));
  expect(told(fetchFn)).toContain(`open on their screen is ${PRESS}`);
  expect(told(fetchFn)).not.toContain('"unit"');
});

it("adds a set when 105B wanted to change the finished one", async () => {
  // Even if 105B then loses the exercise, it goes to the open one.
  const fetchFn = sarvam(change(8, 12), one("unclear", 8, 12));
  expect(await run("12 kilos, 8 reps", { ...doneOne, current_exercise: PRESS }, fetchFn)).toEqual(set(PRESS, 8, 12));
  expect(told(fetchFn, 1)).toContain('"last_command":null');
});

it("still changes the finished set when the person corrects it, or when Inko asked", async () => {
  const fixed = { question: null, actions: [{ type: "fix_last", reps: 10 }] };
  expect(await run("No, 10 reps", { ...doneOne, current_exercise: PRESS }, sarvam(change(10, null)))).toMatchObject(fixed);
  expect(await run("10 reps", { ...doneOne, current_exercise: PRESS, inko_just_asked: "reps" }, sarvam(change(10, null)))).toMatchObject(fixed);
});

it("takes a set of the exercise Inko asked about as the answer", async () => {
  const waiting = { ...doneOne, inko_just_asked: "reps" as const };
  expect(await run("Incline dumbbell press 10 reps", waiting, sarvam(one(PRESS, 10, null)))).toMatchObject({ actions: [{ type: "fix_last", reps: 10 }] });
  expect(await run("Another set, 10 reps", waiting, sarvam(one(PRESS, 10, null)))).toMatchObject({ actions: [{ type: "log_sets" }] });
});

it("means the finished exercise by 'one more', though the app has opened the next one", async () => {
  const more = async (patch: Partial<CommandContext>) => {
    const fetchFn = sarvam(one(PRESS, 8, 12));
    await run("One more set, 12 kilos, 8 reps", { ...doneOne, ...patch }, fetchFn);
    return told(fetchFn);
  };
  expect(await more({ current_exercise: "dip" })).toContain(`open on their screen is ${PRESS}`);
  expect(await more({ current_exercise: "dip", today: [...doneOne.today, { exercise_id: "dip", sets: 1 }] })).toContain("open on their screen is dip");
});

it("asks instead of logging to the last exercise when one of the person's own is open", async () => {
  const open = { ...doneOne, current_exercise: "custom" };
  expect(await run("12 kilos, 8 reps", open, sarvam(one(PRESS, 8, 12)))).toEqual({ actions: [], question: "which_exercise" });
  expect(await run("Incline dumbbell press 12 kilos, 8 reps", open, sarvam(one(PRESS, 8, 12)))).toEqual(set(PRESS, 8, 12));
});

it("doesn't take 'that machine' for the exercise on the screen", async () => {
  expect(await run("That machine, 10 reps", { current_exercise: PRESS }, sarvam(one(PRESS, 10, null)))).toEqual({ actions: [], question: "which_exercise" });
});

it("leaves out 'set 2' for the second set", async () => {
  const fetchFn = sarvam(one(PRESS, 8, 12));
  expect(await run("12 kilos, 8 reps, set 2", { ...doneOne, current_exercise: PRESS }, fetchFn)).toEqual(set(PRESS, 8, 12));
  expect(told(fetchFn)).toContain("<speech>12 kilos, 8 reps</speech>");
});
