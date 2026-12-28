import type { CommandContext } from "@inko/shared";
import { afterEach, expect, it, vi } from "vitest";
import { TOOLS, VOICE_EXERCISES } from "../src/actions/tools";
import { chooseActions, type TokenUsage } from "../src/sarvam/llm";

/** Builds an answer the way Sarvam sends it: arguments are JSON text. */
const answer = (...calls: Array<[name: string, args: string]>) => ({
  choices: [
    { message: { content: null, tool_calls: calls.map(([name, args]) => ({ function: { name, arguments: args } })) } },
  ],
});

function fakeSarvam(...bodies: unknown[]) {
  return vi.fn<typeof fetch>(async () => Response.json(bodies.shift()));
}

const run = (fetchFn: typeof fetch, sentence = "hata do") =>
  chooseActions(sentence, { apiKey: "test-key", fetchFn });

const sentBody = (sarvam: ReturnType<typeof fakeSarvam>, call: number) =>
  JSON.parse(sarvam.mock.calls[call]![1]!.body as string);

afterEach(() => vi.useRealTimers());

it("asks 105B for an action with thinking turned off", async () => {
  const sarvam = fakeSarvam(answer(["undo_last", "{}"]));
  expect(await run(sarvam)).toEqual([{ type: "undo_last" }]);

  expect(sarvam.mock.calls[0]![0]).toBe("https://api.sarvam.ai/v2/chat/completions");
  const body = sentBody(sarvam, 0);
  expect(body).toMatchObject({ model: "sarvam-105b", tool_choice: "required", reasoning_effort: "none" });
  expect(body.messages.at(-1).content).toContain("<speech>hata do</speech>");
});

it("returns several actions in order", async () => {
  const sarvam = fakeSarvam(answer(["undo_last", "{}"], ["get_summary", '{"period":"week"}']));
  expect((await run(sarvam)).map((a) => a.type)).toEqual(["undo_last", "get_summary"]);
});

it.each([
  ["broken JSON", answer(["get_summary", "{"])],
  ["an unknown tool", answer(["delete_account", "{}"])],
  ["an exercise that isn't on our list", answer(["set_goal", '{"kind":"day_sets","exercise_id":"yoga","target":5}'])],
  ["plain text", { choices: [{ message: { content: "Hello!" } }] }],
])("asks once more after %s", async (_name, bad) => {
  const sarvam = fakeSarvam(bad, answer(["undo_last", "{}"]));
  expect(await run(sarvam)).toEqual([{ type: "undo_last" }]);
  expect(sentBody(sarvam, 1).messages.at(-1).content).toContain("could not be used");
});

it("gives up after two unusable answers", async () => {
  const sarvam = fakeSarvam({}, {});
  await expect(run(sarvam)).rejects.toMatchObject({ code: "not_understood" });
  expect(sarvam).toHaveBeenCalledTimes(2);
});

// Sarvam reuses only what is exactly the same from the start of the prompt. A date,
// a name or the workout in there would make every request 40 times dearer to read.
it("starts every prompt the same way, so Sarvam can reuse it", async () => {
  /** Text, because a different order of the same fields would also miss the cache. */
  const start = async (time: string, sentence: string, context?: CommandContext) => {
    vi.useFakeTimers({ now: new Date(time) });
    // Loaded again each time, to catch a date that is read once when the server starts.
    vi.resetModules();
    const fresh = await import("../src/sarvam/llm");
    const sarvam = fakeSarvam(answer(["undo_last", "{}"]));
    await fresh.chooseActions(sentence, { apiKey: "test-key", fetchFn: sarvam, context });
    const { tools, messages } = sentBody(sarvam, 0);
    expect(messages).toHaveLength(2);
    return JSON.stringify([tools, messages[0]]);
  };

  const first = await start("2026-12-26T09:00:00Z", "Bench 60 kilo, 8 reps");
  const second = await start("2027-03-01T21:30:00Z", "नहीं, 10 reps", {
    today: [{ exercise_id: "back_squat", sets: 3 }],
    goals: [{ kind: "week_days", exercise_id: null, target: 4 }],
    last_command: { exercise_id: "back_squat", sets_added: 1 },
    inko_just_asked: "reps" as const,
    open_exercise: null,
    unit: "kg" as const,
  });
  expect(second).toBe(first);
});

it.each([
  ["reused tokens", { prompt_tokens: 3009, completion_tokens: 101, prompt_tokens_details: { cached_tokens: 2976 } }, [{ prompt: 3009, cached: 2976, output: 101 }]],
  ["nothing reused", { prompt_tokens: 3009, completion_tokens: 101, prompt_tokens_details: null }, [{ prompt: 3009, cached: 0, output: 101 }]],
  ["counts in a format we don't know", { prompt_tokens: "many" }, []],
  ["no counts", undefined, []],
])("reports %s without affecting the answer", async (_name, usage, expected) => {
  const sarvam = fakeSarvam({ ...answer(["undo_last", "{}"]), usage });
  const reported: TokenUsage[] = [];
  const actions = await chooseActions("hata do", { apiKey: "test-key", fetchFn: sarvam, onUsage: (u) => reported.push(u) });
  expect(actions).toEqual([{ type: "undo_last" }]);
  expect(reported).toEqual(expected);
});

// Voice can't save time yet, and a longer list made 105B misread other sets.
it("doesn't offer cardio to 105B", () => {
  expect(VOICE_EXERCISES.map((e) => e.id)).toContain("plank");
  expect(VOICE_EXERCISES.filter((e) => e.muscleGroup === "cardio")).toEqual([]);
  expect(JSON.stringify(TOOLS)).not.toContain("treadmill");
});
