import { expect, it, vi } from "vitest";
import { chooseActions } from "../src/sarvam/llm";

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
