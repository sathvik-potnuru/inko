import type { CommandContext } from "@inko/shared";
import { describe, expect, it, vi } from "vitest";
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
  expect(sentContext(sarvam)).toContain('open on their screen is flat_barbell_bench');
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

it("joins a set that 105B split at a comma", async () => {
  const split = ["log_sets", { exercise_id: "lateral_raise", mode: "add", groups: [{ sets: 1, reps: null, weight: 13, unit: "kg" }, { sets: 1, reps: 15, weight: null, unit: null }] }] as [string, object];
  expect(await run("13 kilos, 15 reps.", { ...EMPTY_CONTEXT, open_exercise: "lateral_raise" }, fakeSarvam(split))).toEqual({
    actions: [{ type: "log_sets", exercise_id: "lateral_raise", mode: "add", groups: [{ sets: 1, reps: 15, weight_kg: 13 }] }],
    question: null,
  });
});

it("carries a weight said once to the sets after it", async () => {
  const pyramid = ["log_sets", { exercise_id: "flat_barbell_bench", mode: "add", groups: [
    { sets: 1, reps: 10, weight: 60, unit: "kg" }, { sets: 1, reps: 8, weight: null, unit: null }, { sets: 1, reps: 6, weight: null, unit: null },
  ] }] as [string, object];
  const result = await run("60 kilo, 10, 8, 6", BENCH_OPEN, fakeSarvam(pyramid));
  expect(result).toMatchObject({ actions: [{ groups: [{ reps: 10, weight_kg: 60 }, { reps: 8, weight_kg: 60 }, { reps: 6, weight_kg: 60 }] }], question: null });
});

it.each([
  ["swapped", [{ sets: 1, reps: 15, weight: 35, unit: "kg" }]],
  ["split in two", [{ sets: 1, reps: 15, weight: null, unit: null }, { sets: 1, reps: 35, weight: null, unit: null }]],
])("puts the numbers where the speaker said when 105B %s them", async (_how, groups) => {
  const result = await run("15 kilos, 35 reps.", { ...EMPTY_CONTEXT, open_exercise: "cable_crossover" }, fakeSarvam(["log_sets", { exercise_id: "cable_crossover", mode: "add", groups }]));
  expect(result).toEqual({
    actions: [{ type: "log_sets", exercise_id: "cable_crossover", mode: "add", groups: [{ sets: 1, reps: 35, weight_kg: 15 }] }],
    question: null,
  });
});

it("leaves a sentence with more numbers to 105B", async () => {
  const sets = ["log_sets", { exercise_id: "flat_barbell_bench", mode: "add", groups: [{ sets: 3, reps: 10, weight: 60, unit: "kg" }] }] as [string, object];
  expect(await run("3 sets, 60 kilo, 10 reps", BENCH_OPEN, fakeSarvam(sets))).toMatchObject({ actions: [{ groups: [{ sets: 3, reps: 10, weight_kg: 60 }] }] });
});

it("reads number words next to their units too", async () => {
  const swapped = ["log_sets", { exercise_id: "cable_crossover", mode: "add", groups: [{ sets: 1, reps: 12, weight: 8, unit: "kg" }] }] as [string, object];
  const result = await run("barah kilo aath reps", { ...EMPTY_CONTEXT, open_exercise: "cable_crossover" }, fakeSarvam(swapped));
  expect(result).toMatchObject({ actions: [{ groups: [{ sets: 1, reps: 8, weight_kg: 12 }] }], question: null });
});

it("uses the one exercise the sentence names when 105B picks another", async () => {
  const result = await run("Dumbbell curls, 12 kilos, 12 reps, new exercise.", BENCH_OPEN, fakeSarvam(logSets("barbell_curl", 12, 12)));
  expect(result).toMatchObject({ actions: [{ exercise_id: "dumbbell_curl" }], question: null });
});

it("keeps 105B's pick when the name said could mean it", async () => {
  // After incline bench, "bench" usually means incline bench again.
  const result = await run("bench 60 kilo 8 reps", BENCH_OPEN, fakeSarvam(logSets("incline_barbell_bench", 8, 60)));
  expect(result).toMatchObject({ actions: [{ exercise_id: "incline_barbell_bench" }], question: null });
});

describe("during the rest", () => {
  const RESTING: CommandContext = { ...EMPTY_CONTEXT, open_exercise: "cable_crossover", last_command: { exercise_id: "cable_crossover", sets_added: 1 } };
  const said = (exercise_id = "cable_crossover") =>
    ["log_sets", { exercise_id, mode: "add", groups: [{ sets: 1, reps: 35, weight: 15, unit: "kg" }] }] as [string, object];

  it("reads numbers alone as the next set", async () => {
    const result = await run("15 kilos, 35 reps.", RESTING, fakeSarvam(said()));
    expect(result).toMatchObject({ actions: [{ type: "log_sets", exercise_id: "cable_crossover", groups: [{ sets: 1, reps: 35, weight_kg: 15 }] }], question: null });
  });

  it.each(["No, 15 kilos, 35 reps", "15 kilo 35 reps tha"])("changes the last set when the person says so: %s", async (sentence) => {
    const change = ["fix_last", { which: "all", exercise_id: null, sets: null, reps: 35, weight: 15, unit: "kg" }] as [string, object];
    expect(await run(sentence, RESTING, fakeSarvam(change))).toMatchObject({ actions: [{ type: "fix_last", reps: 35, weight_kg: 15 }], question: null });
  });

  it("reads the same words as a new set once the rest is over", async () => {
    const result = await run("15 kilos, 35 reps.", { ...RESTING, last_command: null }, fakeSarvam(said()));
    expect(result).toMatchObject({ actions: [{ type: "log_sets", exercise_id: "cable_crossover" }], question: null });
  });

  it("goes to another exercise when one is named", async () => {
    const result = await run("Dumbbell curls, 15 kilos, 35 reps", RESTING, fakeSarvam(said("dumbbell_curl")));
    expect(result).toMatchObject({ actions: [{ type: "log_sets", exercise_id: "dumbbell_curl" }], question: null });
  });

  it("adds a set when asked for another one", async () => {
    const result = await run("ek aur set, 15 kilos, 35 reps", RESTING, fakeSarvam(said()));
    expect(result).toMatchObject({ actions: [{ type: "log_sets" }], question: null });
  });
});

describe("the number of the next set", () => {
  const ONE_DONE: CommandContext = { ...BENCH_OPEN, today: [{ exercise_id: "flat_barbell_bench", sets: 1 }] };
  const twoSets = ["log_sets", { exercise_id: "flat_barbell_bench", mode: "add", groups: [{ sets: 2, reps: 8, weight: 12, unit: "kg" }] }] as [string, object];

  it.each(["12 kilos, 8 reps, set 2", "set 2, 12 kilos 8 reps", "second set 12 kilos 8 reps", "2nd set, 12 kilos, 8 reps"])(
    "isn't read as two sets: %s",
    async (sentence) => {
      const sarvam = fakeSarvam(logSets("flat_barbell_bench", 8, 12));
      const result = await run(sentence, ONE_DONE, sarvam);
      expect(result).toMatchObject({ actions: [{ groups: [{ sets: 1, reps: 8, weight_kg: 12 }] }], question: null });
      expect(sentContext(sarvam)).not.toMatch(/set 2|second set|2nd set/i);
    },
  );

  it("leaves a number that isn't the next set's alone", async () => {
    const sarvam = fakeSarvam(twoSets);
    await run("12 kilos 8 reps, 2 sets", BENCH_OPEN, sarvam);
    expect(sentContext(sarvam)).toContain("2 sets");
  });
});

describe("a weight said with no unit", () => {
  it("uses the person's unit", async () => {
    const result = await run("135, 8 reps", { ...BENCH_OPEN, unit: "lb" }, fakeSarvam(logSets("flat_barbell_bench", 8, 135)));
    expect(result).toMatchObject({ actions: [{ groups: [{ reps: 8, weight_kg: 61.23 }] }] });
  });

  it("keeps a unit that was said", async () => {
    const result = await run("60 kilo, 8 reps", { ...BENCH_OPEN, unit: "lb" }, fakeSarvam(logSets("flat_barbell_bench", 8, 60)));
    expect(result).toMatchObject({ actions: [{ groups: [{ weight_kg: 60 }] }] });
  });
});

it("drops empty sets 105B added after a whole one, but keeps one with a new weight", async () => {
  const groups = [{ sets: 3, reps: 10, weight: 12, unit: "kg" }, { sets: 1, reps: null, weight: 12, unit: "kg" }, { sets: 1, reps: null, weight: null, unit: null }];
  const extra = await run("3 sets of 10, 12 kilo", BENCH_OPEN, fakeSarvam(["log_sets", { exercise_id: "flat_barbell_bench", mode: "add", groups }]));
  expect(extra).toMatchObject({ actions: [{ groups: [{ sets: 3, reps: 10, weight_kg: 12 }] }], question: null });
  const heavier = [{ sets: 1, reps: 10, weight: 12, unit: "kg" }, { sets: 1, reps: null, weight: 15, unit: "kg" }];
  const next = await run("12 kilo 10 reps, then 15 kilo", BENCH_OPEN, fakeSarvam(["log_sets", { exercise_id: "flat_barbell_bench", mode: "add", groups: heavier }]));
  expect(next).toMatchObject({ actions: [{ groups: [{ weight_kg: 12 }, { weight_kg: 15, reps: null }] }] });
});

it("keeps pounds when 105B splits a set and leaves the unit out", async () => {
  const groups = [{ sets: 1, reps: 35, weight: null, unit: null }, { sets: 1, reps: 10, weight: null, unit: null }];
  const result = await run("35 pounds, 10 reps", BENCH_OPEN, fakeSarvam(["log_sets", { exercise_id: "flat_barbell_bench", mode: "add", groups }]));
  expect(result).toMatchObject({ actions: [{ groups: [{ sets: 1, reps: 10, weight_kg: 15.88 }] }], question: null });
});
