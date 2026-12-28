import type { Action, CommandContext, SetGroup } from "@inko/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../src/index";
import { EMPTY_CONTEXT } from "../src/sarvam/llm";
import { soundsRight } from "../src/sarvam/prism";
import { understand } from "../src/understand";

const log = (groups: SetGroup[], exercise_id = "flat_barbell_bench"): Action => ({ type: "log_sets", exercise_id, mode: "add", groups });
const BENCH = log([{ sets: 1, reps: 8, weight_kg: 60 }]);
const AFTER_BENCH: CommandContext = { ...EMPTY_CONTEXT, last_command: { exercise_id: "flat_barbell_bench", sets_added: 1 } };

/** Prism, answering with this score. */
const prism = (score: number) => vi.fn<typeof fetch>(async () => Response.json({ answers: { meant: { type: "noul", noul: score } } }));
const ask = (fetchFn: typeof fetch, actions: Action[], context = EMPTY_CONTEXT) =>
  soundsRight("Bench 60 kilo, 8 reps", actions, context, { apiKey: "test-key", fetchFn });
const sent = (fetchFn: ReturnType<typeof prism>) => JSON.parse(fetchFn.mock.calls[0]![1]!.body as string);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each([[0.9, true], [0.15, true], [0.14, false], [0.02, false]])("a score of %s means right: %s", async (score, right) => {
  expect(await ask(prism(score), [BENCH])).toBe(right);
});

it("asks about the sentence, the entry in plain words and what came before", async () => {
  const fetchFn = prism(0.9);
  await ask(fetchFn, [BENCH], { ...AFTER_BENCH, inko_just_asked: "reps" });
  expect(fetchFn.mock.calls[0]![0]).toBe("https://api.sarvam.ai/v2/systemone");
  expect(sent(fetchFn)).toEqual({
    model: "sarvam-prism",
    state: { speaker_said: "Bench 60 kilo, 8 reps", earlier_entry: "1 set(s) of Flat barbell bench", app_just_asked_for: "reps" },
    questions: {
      meant: {
        type: "noul",
        instructions: 'A gym app wants to save this: "Add new, already done: Flat barbell bench: 1 set, 60 kg, 8 reps". Is that exactly what the speaker meant?',
      },
    },
  });
});

it("knows the open exercise, and speaks in the person's own unit", async () => {
  const fetchFn = prism(0.9);
  await ask(fetchFn, [log([{ sets: 1, reps: 5, weight_kg: 61.23 }])], { ...EMPTY_CONTEXT, open_exercise: "flat_barbell_bench", unit: "lb" });
  expect(sent(fetchFn).state.exercise_open_on_screen).toBe("Flat barbell bench");
  expect(sent(fetchFn).questions.meant.instructions).toContain("1 set, 135 lb, 5 reps");

  const same = prism(0.9);
  await ask(same, [BENCH], { ...AFTER_BENCH, open_exercise: "flat_barbell_bench" });
  expect(sent(same).state).not.toHaveProperty("exercise_open_on_screen");
});

it.each<[string, Action[]]>([
  ["Add new, already done: Back squat: 3 sets, weight not said, 5 reps each", [log([{ sets: 3, reps: 5, weight_kg: null }], "back_squat")]],
  ["1 set, 60 kg, 10 reps; then 1 set, 60 kg, reps not said", [log([{ sets: 1, reps: 10, weight_kg: 60 }, { sets: 1, reps: null, weight_kg: 60 }])]],
  ["60 kg, 8 reps. AND Add new, already done: Back squat: 1 set, 80 kg, 5 reps", [BENCH, log([{ sets: 1, reps: 5, weight_kg: 80 }], "back_squat")]],
  ["Set today's total for Flat barbell bench to: 1 set, 60 kg, 8 reps", [{ ...BENCH, mode: "day_total" } as Action]],
  ["Change the earlier Flat barbell bench entry: reps to 10, weight to 65 kg", [{ type: "fix_last", which: "all", exercise_id: null, sets: null, reps: 10, weight_kg: 65 }]],
  ["Delete the earlier Flat barbell bench entry", [{ type: "undo_last" }]],
])("describes it as: %s", async (words, actions) => {
  const fetchFn = prism(0.9);
  await ask(fetchFn, actions, AFTER_BENCH);
  expect(sent(fetchFn).questions.meant.instructions).toContain(words);
});

it.each<[string, Action]>([
  ["a goal", { type: "set_goal", kind: "week_days", exercise_id: null, target: 4 }],
  ["a summary", { type: "get_summary", period: "today" }],
  ["a timed exercise", log([{ sets: 1, reps: null, weight_kg: null }], "plank")],
])("leaves %s to the app, which explains that it comes later", async (_name, action) => {
  const fetchFn = prism(0);
  expect(await ask(fetchFn, [action])).toBe(true);
  expect(fetchFn).not.toHaveBeenCalled();
});

it("doesn't doubt a set still waiting for its reps, because Inko asks for them anyway", async () => {
  const fetchFn = prism(0);
  expect(await ask(fetchFn, [log([{ sets: 1, reps: null, weight_kg: 80 }], "back_squat")])).toBe(true);
  expect(fetchFn).not.toHaveBeenCalled();
});

it("still checks when only some of the sets have no reps", async () => {
  const some = log([{ sets: 1, reps: 10, weight_kg: 60 }, { sets: 1, reps: null, weight_kg: 60 }]);
  expect(await ask(prism(0), [some])).toBe(false);
  expect(await ask(prism(0), [BENCH, log([{ sets: 1, reps: null, weight_kg: 80 }], "back_squat")])).toBe(false);
});

it.each<[string, () => Promise<Response>]>([
  ["busy", async () => Response.json({}, { status: 429 })],
  ["down", async () => Promise.reject(new Error("no connection"))],
  ["out of credits", async () => Response.json({}, { status: 402 })],
  ["answering in a new format", async () => Response.json({ answers: {} })],
])("lets the set through when Prism is %s, and doesn't try again", async (_name, answer) => {
  const fetchFn = vi.fn<typeof fetch>(answer);
  expect(await ask(fetchFn, [BENCH])).toBe(true);
  expect(fetchFn).toHaveBeenCalledOnce();
});

it("waits a second at most", async () => {
  const slow: typeof fetch = (_url, init) => new Promise((_, reject) => init!.signal!.addEventListener("abort", () => reject(new Error("aborted"))));
  const startedAt = Date.now();
  expect(await ask(slow, [BENCH])).toBe(true);
  expect(Date.now() - startedAt).toBeLessThan(2000);
});

/** Both models, as the server calls them: 105B hears a bench set, then Prism gives its score. */
const both = (score: number) =>
  vi.fn<typeof fetch>(async (url) =>
    String(url).endsWith("/systemone")
      ? Response.json({ answers: { meant: { noul: score } } })
      : Response.json({
          choices: [{ message: { tool_calls: [{ function: { name: "log_sets", arguments: JSON.stringify({ exercise_id: "flat_barbell_bench", mode: "add", groups: [{ sets: 1, reps: 60, weight: 8, unit: "kg" }] }) } }] } }],
        }),
  );

it("asks instead of saving when Prism doubts numbers that were said, but swapped", async () => {
  const scores: number[] = [];
  const options = { apiKey: "test-key", doubleCheck: true, onScore: (score: number) => scores.push(score) };
  expect(await understand("Bench 60 kilo, 8 reps", EMPTY_CONTEXT, { ...options, fetchFn: both(0.03) })).toEqual({ actions: [], question: "unclear" });
  expect(await understand("Bench 60 kilo, 8 reps", EMPTY_CONTEXT, { ...options, fetchFn: both(0.8) })).toMatchObject({ question: null });
  expect(scores).toEqual([0.03, 0.8]);
});

it.each([
  ["on", 200, "unclear", 2],
  [undefined, 200, "unclear", 2],
  ["off", 200, null, 1],
  ["maybe", 400, undefined, 0],
])("follows the person's choice: %s", async (choice, status, question, requests) => {
  const sarvam = both(0.03);
  vi.stubGlobal("fetch", sarvam);
  const body = new FormData();
  body.append("id", "5f0c0f0e-6f0a-4c1e-9d55-0b7c2f1f9a10");
  body.append("text", "Bench 60 kilo, 8 reps");
  if (choice) body.append("double_check", choice);
  const response = await app.request("/v1/commands", { method: "POST", body }, { SARVAM_API_KEY: "test-key", DEV_SKIP_LOGIN: "1" });
  expect(response.status).toBe(status);
  expect(((await response.json()) as { question?: string | null }).question).toBe(question);
  expect(sarvam).toHaveBeenCalledTimes(requests);
});

describe("what Prism is given", () => {
  const sent = (sarvam: ReturnType<typeof vi.fn>) => JSON.stringify(JSON.parse(sarvam.mock.calls[0]![1]!.body as string));

  it("gets the weight in the person's unit and 'one more' in English", async () => {
    const sarvam = vi.fn<typeof fetch>(async () => Response.json({ answers: { meant: { noul: 0.9 } } }));
    const set: Action = { type: "log_sets", exercise_id: "flat_barbell_bench", mode: "add", groups: [{ sets: 1, reps: 8, weight_kg: 61.23 }] };
    await soundsRight("ek aur set, 135, 8 reps", [set], { ...EMPTY_CONTEXT, unit: "lb" }, { apiKey: "k", fetchFn: sarvam });
    expect(sent(sarvam)).toContain("135 lb");
    expect(sent(sarvam)).toContain("one more set, 135, 8 reps");
  });
});
