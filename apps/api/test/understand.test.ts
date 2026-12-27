import type { CommandContext } from "@inko/shared";
import { expect, it, vi } from "vitest";
import { exercisesNamed } from "../src/actions/names";
import { EMPTY_CONTEXT } from "../src/sarvam/llm";
import { understand } from "../src/understand";

/** Sarvam 105B, answering with these tool calls. */
function fakeSarvam(...calls: Array<[name: string, args: object]>) {
  return vi.fn<typeof fetch>(async () =>
    Response.json({
      choices: [{ message: { content: null, tool_calls: calls.map(([name, args]) => ({ function: { name, arguments: JSON.stringify(args) } })) } }],
    }),
  );
}
const logSets = (exercise_id: string, reps: number | null = 8, weight: number | null = 12) =>
  ["log_sets", { exercise_id, mode: "add", groups: [{ sets: 1, reps, weight, unit: weight === null ? null : "kg" }] }] as [string, object];
const run = (sentence: string, context: CommandContext, fetchFn: typeof fetch) => understand(sentence, context, { apiKey: "test-key", fetchFn });
const sentContext = (sarvam: ReturnType<typeof fakeSarvam>) =>
  JSON.parse(sarvam.mock.calls[0]![1]!.body as string).messages.at(-1).content as string;

const BENCH_OPEN: CommandContext = { ...EMPTY_CONTEXT, open_exercise: "flat_barbell_bench" };

it("tells 105B which exercise is open on the screen", async () => {
  const sarvam = fakeSarvam(logSets("flat_barbell_bench"));
  expect(await run("8 reps, 12 kilos", BENCH_OPEN, sarvam)).toMatchObject({ actions: [{ exercise_id: "flat_barbell_bench" }], question: null });
  expect(sentContext(sarvam)).toContain('"open_exercise":"flat_barbell_bench"');
});

it("keeps the exercise 105B heard, even when another one is open", async () => {
  const result = await run("Lateral raises 10 reps, 5 kilo", BENCH_OPEN, fakeSarvam(logSets("lateral_raise", 10, 5)));
  expect(result).toMatchObject({ actions: [{ exercise_id: "lateral_raise" }], question: null });
});

it("drops an empty extra set that 105B sometimes adds", async () => {
  const result = await run("10 reps, 20 kilo", BENCH_OPEN, fakeSarvam(logSets("flat_barbell_bench", 10, 20), logSets("flat_barbell_bench", null, null)));
  expect(result).toEqual({
    actions: [{ type: "log_sets", exercise_id: "flat_barbell_bench", mode: "add", groups: [{ sets: 1, reps: 10, weight_kg: 20 }] }],
    question: null,
  });
});

it("still asks which exercise when 105B can't tell", async () => {
  expect(await run("that machine, 3 sets of 10", BENCH_OPEN, fakeSarvam(logSets("unclear")))).toEqual({ actions: [], question: "which_exercise" });
});

it("finds names said in the plural", () => {
  expect(exercisesNamed("lateral raises 10 reps")).toEqual(["lateral_raise"]);
  expect(exercisesNamed("3 sets of bench presses")).toEqual(["flat_barbell_bench"]);
});
