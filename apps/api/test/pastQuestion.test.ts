/** "Ask Inko": what the server says was asked. Sarvam is replaced, so this checks our side only. */
import { afterEach, expect, it, vi } from "vitest";
import app from "../src/index";

function stub(answer: Record<string, unknown>) {
  const sent = vi.fn(async () => Response.json({ choices: [{ message: { tool_calls: [{ function: { name: "answer", arguments: JSON.stringify({ exercise: "none", muscle: null, period: "any", days: null, ...answer }) } }] } }] }));
  vi.stubGlobal("fetch", sent);
  return sent;
}
async function ask(text: string, mode = "ask") {
  const form = new FormData();
  form.append("id", "7b0c4a52-7d0e-4c7f-9d0a-0d5a3f6f7a10");
  form.append("text", text);
  form.append("mode", mode);
  const reply = await app.request("/v1/commands", { method: "POST", body: form }, { SARVAM_API_KEY: "test-key", DEV_SKIP_LOGIN: "1" });
  return (await reply.json()) as any;
}
afterEach(() => vi.unstubAllGlobals());

it("answers the plainest questions without 105B", async () => {
  const sent = stub({});
  expect((await ask("What's my best squat?")).asked).toEqual({ about: "best", exercise: "back_squat", muscle: null, period: "any" });
  expect(sent).not.toHaveBeenCalled();
});

it("asks 105B once about the rest, and never as a set", async () => {
  const sent = stub({ about: "volume", period: "last_week" });
  expect(await ask("How much did I lift last week?")).toMatchObject({ actions: [], question: null, asked: { about: "volume", exercise: null, muscle: null, period: "last_week" } });
  expect(sent).toHaveBeenCalledTimes(1);
});

it.each([
  ["Bench progress in the last 2 months", { about: "progress", exercise: "flat_barbell_bench", period: "last_month" }, { period: { days: 60 } }],
  ["How was my past three weeks", { about: "summary", period: "last_week" }, { period: { days: 21 } }],
  ["What did I do last Friday?", { about: "done", period: "last_days", days: 3 }, { period: "friday" }],
  ["Show my last workout", { about: "done", period: "other" }, { period: "any" }],
  ["What did I do in November", { about: "done", period: "november" }, { period: 11 }],
  ["bench pr", { about: "records", exercise: "flat_barbell_bench" }, { about: "best" }],
  ["chest sets, 10 days", { about: "sets", muscle: "chest", period: "last_days", days: 10 }, { muscle: "chest", period: { days: 10 } }],
])("reads the time and topic of “%s”", async (said, answer, expected) => {
  stub(answer);
  expect((await ask(said)).asked).toMatchObject(expected);
});

it.each([
  ["Bench 60 kilo, 8 reps", { about: "not_about_past_workouts" }, "off_topic"],
  ["what did I do before Diwali", { about: "done", period: "other" }, "unclear"],
  ["what did I do for a while", { about: "done", period: "last_days", days: 0 }, "unclear"],
  ["my best on this", { about: "best", exercise: "unclear" }, "which_exercise"],
])("says why it can't look up “%s”", async (said, answer, question) => {
  stub(answer);
  const body = await ask(said);
  expect(body).toMatchObject({ question, actions: [] });
  expect(body.asked).toBeUndefined();
});

it("refuses a mode it doesn't know", async () => expect((await ask("hello", "delete")).error.code).toBe("bad_request"));
