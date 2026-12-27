import type { CommandContext } from "@inko/shared";
import { expect, it, vi } from "vitest";
import { EMPTY_CONTEXT } from "../src/sarvam/llm";
import { understand } from "../src/understand";

/** Sarvam 105B, giving these answers in turn. */
function fakeSarvam(...answers: Array<[name: string, args: object]>) {
  return vi.fn<typeof fetch>(async () =>
    Response.json({
      choices: [{ message: { content: null, tool_calls: [answers.shift()!].map(([name, args]) => ({ function: { name, arguments: JSON.stringify(args) } })) } }],
    }),
  );
}
const logSets = (exercise_id: string) => ["log_sets", { exercise_id, mode: "add", groups: [{ sets: 1, reps: 8, weight: 12, unit: "kg" }] }] as [string, object];
const run = (sentence: string, context: CommandContext, fetchFn: typeof fetch) => understand(sentence, context, { apiKey: "test-key", fetchFn });
const sentContext = (sarvam: ReturnType<typeof fakeSarvam>) =>
  JSON.parse(sarvam.mock.calls[0]![1]!.body as string).messages.at(-1).content as string;

const ROW_OPEN: CommandContext = { ...EMPTY_CONTEXT, open_exercise: "barbell_row" };
const ROW_SET = { type: "log_sets", exercise_id: "barbell_row", mode: "add", groups: [{ sets: 1, reps: 8, weight_kg: 12 }] };

it("puts a set that names no exercise on the one open on the screen", async () => {
  const sarvam = fakeSarvam(logSets("unclear"));
  expect(await run("8 reps, 12 kilos", ROW_OPEN, sarvam)).toEqual({ actions: [ROW_SET], question: null });
  expect(sentContext(sarvam)).toContain('"open_exercise":"barbell_row"');
});

it("prefers the open exercise to the last one logged by voice", async () => {
  const context = { ...ROW_OPEN, last_command: { exercise_id: "flat_barbell_bench", sets_added: 1 } };
  expect(await run("8 reps, 12 kilos", context, fakeSarvam(logSets("flat_barbell_bench")))).toEqual({ actions: [ROW_SET], question: null });
});

it("keeps an exercise the sentence names", async () => {
  const result = await run("Lat pulldown 8 reps, 12 kilos", ROW_OPEN, fakeSarvam(logSets("lat_pulldown")));
  expect(result).toMatchObject({ actions: [{ exercise_id: "lat_pulldown" }], question: null });
});

it("still asks which exercise when none is open", async () => {
  expect(await run("8 reps, 12 kilos", EMPTY_CONTEXT, fakeSarvam(logSets("unclear")))).toEqual({ actions: [], question: "which_exercise" });
});
