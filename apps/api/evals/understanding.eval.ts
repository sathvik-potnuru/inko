import type { Action } from "@inko/shared";
import { expect, it } from "vitest";
import { checkActions, type CheckResult } from "../src/actions/check";
import { chooseActions, EMPTY_CONTEXT, type ChooseOptions } from "../src/sarvam/llm";
import { CORRECTIONS, EXAMPLES, UNSEEN_CORRECTIONS, type Example } from "./sentences";

/**
 * Sends all 60 sentences to the real Sarvam API. Run it with `npm run eval`
 * after changing the instructions. It uses credits (well under ₹2 a run), so it
 * is separate from `npm test`.
 *
 * Wait a minute between runs: Sarvam allows 60 requests a minute.
 */

// The server's types don't include Node's `process`, and only this file needs it.
declare const process: { env: Record<string, string | undefined> };
const apiKey = process.env.SARVAM_API_KEY ?? "";
const model = (process.env.EVAL_MODEL ?? "sarvam-105b") as ChooseOptions["model"];
const AT_ONCE = 8;

interface Outcome {
  example: Example;
  got: CheckResult | { error: string };
  ms: number;
}

async function tryExample(example: Example): Promise<Outcome> {
  const startedAt = Date.now();
  const got = await chooseActions(example.say, { apiKey, model, context: { ...EMPTY_CONTEXT, ...example.state } })
    .then((raw) => checkActions(raw, example.say, example.state?.last_command?.exercise_id))
    .catch((error) => ({ error: String(error) }));
  return { example, got, ms: Date.now() - startedAt };
}

/** Every number that would be saved, in order. */
const numbersIn = (actions: Action[]): string[] => JSON.stringify(actions).match(/(?<=:)\d+(\.\d+)?/g) ?? [];

it.each([
  { name: "everyday sentences", examples: EXAMPLES, atLeast: 36 },
  { name: "corrections", examples: CORRECTIONS, atLeast: 11 },
  { name: "unseen corrections", examples: UNSEEN_CORRECTIONS, atLeast: 7 },
])("understands $name, saving nothing wrong", { timeout: 60_000 }, async ({ name, examples, atLeast }) => {
  const outcomes: Outcome[] = [];
  const waiting = [...examples];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) outcomes.push(await tryExample(next));
    }),
  );

  const isRight = ({ example, got }: Outcome) => {
    if ("error" in got) return false;
    const answer = got.question ?? got.actions;
    // toEqual ignores key order, which JSON text would not.
    try {
      expect(answer).toEqual(example.expect);
      return true;
    } catch {
      return false;
    }
  };
  const setsIn = (action: Action) =>
    action.type === "log_sets" ? action.groups.reduce((sum, group) => sum + group.sets, 0) : 0;
  // Worse than asking again: saving a number, set or exercise nobody meant.
  const savesWrongData = ({ example, got }: Outcome) => {
    if ("error" in got) return false;
    const wanted = typeof example.expect === "string" ? [] : example.expect;
    return got.actions.some((action, i) => {
      const want = wanted[i];
      if (!want) return true;
      const wrongExercise =
        "exercise_id" in action && "exercise_id" in want && action.exercise_id !== want.exercise_id;
      return wrongExercise || setsIn(action) !== setsIn(want) || numbersIn([action]).some((n) => !numbersIn([want]).includes(n));
    });
  };

  const wrong = outcomes.filter((o) => !isRight(o));
  for (const { example, got } of wrong) {
    console.log(`WRONG  ${example.say}\n  want ${JSON.stringify(example.expect)}\n  got  ${JSON.stringify(got)}`);
  }
  const times = outcomes.map((o) => o.ms).sort((a, b) => a - b);
  const bad = outcomes.filter(savesWrongData);
  console.log(
    `${model}, ${name}: ${outcomes.length - wrong.length}/${outcomes.length} right, ${bad.length} would save wrong data, ` +
      `middle time ${times[Math.floor(times.length / 2)]} ms, slowest ${times.at(-1)} ms`,
  );
  expect(bad.map((o) => o.example.say)).toEqual([]);
  expect(outcomes.length - wrong.length).toBeGreaterThanOrEqual(atLeast);
});
