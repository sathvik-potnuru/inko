import type { Action } from "@inko/shared";
import { expect, it } from "vitest";
import type { CheckResult } from "../src/actions/check";
import { EMPTY_CONTEXT, type ChooseOptions } from "../src/sarvam/llm";
import { understand } from "../src/understand";
import { CORRECTIONS, EXAMPLES, NEW_EXERCISES, NEXT_SETS, NUMBER_WORDS, OPEN_EXERCISE, SET_COUNTS, UNSEEN_CORRECTIONS, WRONG_EXERCISE, type Example } from "./sentences";

/**
 * Sends all 194 sentences to the real Sarvam API. Run it with `npm run eval`
 * after changing the instructions. It uses credits (well under ₹2 a run), so it
 * is separate from `npm test`.
 *
 * Sarvam's docs allow 60 requests a minute, but we were refused well below that. So
 * when Sarvam is busy it waits and tries again, and a run can take a few minutes.
 * To check one group quickly, add `-- -t "next sets"`.
 *
 * With EVAL_DOUBLE_CHECK=1, Prism looks at every answer too, like in the app.
 */

// The server's types don't include Node's `process`, and only this file needs it.
declare const process: { env: Record<string, string | undefined> };
const apiKey = process.env.SARVAM_API_KEY ?? "";
const model = (process.env.EVAL_MODEL ?? "sarvam-105b") as ChooseOptions["model"];
const doubleCheck = process.env.EVAL_DOUBLE_CHECK === "1";
const AT_ONCE = 8;
/** Time between sentences, to stay under Sarvam's limit. */
const GAP_MS = 1200;
const BUSY_WAIT_MS = 15_000;
const BUSY_TRIES = 8;

let nextStart = 0;
/** Waits for this sentence's turn. */
async function takeTurn(): Promise<void> {
  const start = Math.max(Date.now(), nextStart);
  nextStart = start + GAP_MS;
  await new Promise((resolve) => setTimeout(resolve, start - Date.now()));
}

interface Outcome {
  example: Example;
  got: CheckResult | { error: string };
  ms: number;
}

async function tryExample(example: Example): Promise<Outcome> {
  await takeTurn();
  let startedAt = Date.now();
  const ask = () => understand(example.say, { ...EMPTY_CONTEXT, ...example.state }, { apiKey, model, doubleCheck });
  const got = await ask()
    .catch(async (error) => {
      // A busy server says nothing about how well 105B understands.
      for (let tries = 0; tries < BUSY_TRIES && String(error).includes("sarvam_busy"); tries++) {
        await new Promise((resolve) => setTimeout(resolve, BUSY_WAIT_MS));
        await takeTurn();
        startedAt = Date.now();
        try {
          return await ask();
        } catch (next) {
          error = next;
        }
      }
      throw error;
    })
    .catch((error) => ({ error: String(error) }));
  return { example, got, ms: Date.now() - startedAt };
}

/** Every number that would be saved, in order. */
const numbersIn = (actions: Action[]): string[] => JSON.stringify(actions).match(/(?<=:)\d+(\.\d+)?/g) ?? [];

it.each([
  { name: "everyday sentences", examples: EXAMPLES, atLeast: 36 },
  { name: "corrections", examples: CORRECTIONS, atLeast: 11 },
  { name: "unseen corrections", examples: UNSEEN_CORRECTIONS, atLeast: 7 },
  { name: "wrong exercise", examples: WRONG_EXERCISE, atLeast: 44 },
  { name: "set counts", examples: SET_COUNTS, atLeast: 6 },
  { name: "next sets", examples: NEXT_SETS, atLeast: 18 },
  // In the app, the last exercise is usually still on the screen.
  { name: "sets with the page open", examples: NEXT_SETS.map((e) => ({ ...e, state: { ...e.state, open_exercise: e.state?.last_command?.exercise_id ?? null } })), atLeast: 18 },
  { name: "new exercises", examples: NEW_EXERCISES, atLeast: 13 },
  { name: "number words", examples: NUMBER_WORDS, atLeast: 8 },
  { name: "open exercise", examples: OPEN_EXERCISE, atLeast: 18 },
])("understands $name, saving nothing wrong", { timeout: 300_000 }, async ({ name, examples, atLeast }) => {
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
    `${model}${doubleCheck ? " + Prism" : ""}, ${name}: ${outcomes.length - wrong.length}/${outcomes.length} right, ${bad.length} would save wrong data, ` +
      `middle time ${times[Math.floor(times.length / 2)]} ms, slowest ${times.at(-1)} ms`,
  );
  expect(bad.map((o) => o.example.say)).toEqual([]);
  expect(outcomes.length - wrong.length).toBeGreaterThanOrEqual(atLeast);
});
