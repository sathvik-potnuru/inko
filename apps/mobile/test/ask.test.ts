import type { CommandResult } from "@inko/shared";
import { describe, expect, it } from "vitest";
import { LOG_IN_WORKOUT, lookUp, NAME_IT, respond, soundsLikeAQuestion, suggestions, WHAT_TO_ASK, type AskData } from "../src/lib/ask";
import type { Workout } from "../src/lib/types";
import { VOICE_TEXT } from "../src/lib/voiceText";

const NOW = new Date(2026, 11, 23, 19, 0);
const en = VOICE_TEXT.en;
let n = 0;
function did(daysAgo: number, exerciseId: string, weightKg: number | null = 60, reps = 8): Workout {
  const at = new Date(2026, 11, 23 - daysAgo, 18, 0).toISOString();
  return {
    id: `w${++n}`, name: "W", routineId: null, startedAt: at, endedAt: at, notes: "",
    exercises: [{ id: `e${n}`, exerciseId, restSeconds: 60, notes: "", sets: [{ id: `s${n}`, type: "normal", weightKg, reps, seconds: null, done: true }] }],
  };
}
const data = (...workouts: Workout[]): AskData => ({ workouts, active: null, weeklyGoal: 4, unit: "kg" });
const heard = (part: Partial<CommandResult>): CommandResult => ({ id: "i", transcript: "t", lang: "en-IN", actions: [], question: null, timings_ms: { stt: 0, llm: 0 }, ...part });
const labels = (d: AskData) => suggestions(d, en, NOW).map((q) => q.label);
const LIFTS = data(did(1, "back_squat", 100, 5), did(3, "flat_barbell_bench", 70), did(9, "flat_barbell_bench", 60));

describe("examples", () => {
  it("offers none before the first workout", () => expect(labels(data())).toEqual([]));

  it("uses the exercise done most and the muscle that waited longest", () => {
    expect(labels(LIFTS)).toEqual([
      "How am I doing this week?",
      "What's my best flat barbell bench?",
      "When did I last train chest?",
      "How many times did I train this month?",
    ]);
  });

  it("every example has an answer", () => {
    for (const q of suggestions(LIFTS, en, NOW)) expect(lookUp(q.asks, LIFTS, en, NOW).ok).toBe(true);
  });

  it("leaves out what has no answer: no weights, and nothing this month", () => {
    expect(labels(data(did(40, "push_up", null, 12)))).toEqual(["How am I doing this week?", "When did I last train chest?"]);
  });
});

describe("answers", () => {
  const ask = (part: Partial<CommandResult>) => respond(heard(part), LIFTS, en, NOW);

  it("answers a question about an exercise", () => {
    expect(ask({ control: { type: "ask", about: "best", exercise: "flat_barbell_bench", muscle: null, period: "any" } }).message).toBe("Flat barbell bench: 70 kg × 8, 3 days ago.");
  });

  it("answers how it's going", () => expect(ask({ actions: [{ type: "get_summary", period: "week" }] }).message).toContain("of 4 days this week"));

  it("asks for a name when there is no exercise on the screen", () => {
    expect(ask({ control: { type: "ask", about: "last", exercise: "open", muscle: null, period: "any" } }).message).toBe(NAME_IT);
  });

  it("never logs a set or changes the rest timer", () => {
    expect(ask({ actions: [{ type: "log_sets", exercise_id: "back_squat", sets: [{ weight_kg: 60, reps: 8 }] }] as unknown as CommandResult["actions"] })).toMatchObject({ ok: false, message: LOG_IN_WORKOUT });
    expect(ask({ control: { type: "repeat" } })).toMatchObject({ ok: false, message: LOG_IN_WORKOUT });
  });

  it("says what it can do when it can't help", () => expect(ask({ question: "off_topic" })).toMatchObject({ ok: false, message: WHAT_TO_ASK }));
});

describe("search or question", () => {
  it.each(["how am I doing", "What was my best squat", "bench last month?", "मेरा बेस्ट bench", "నా బెస్ట్ squat"])("asks Inko: %s", (t) => expect(soundsLikeAQuestion(t)).toBe(true));
  it.each(["bench", "lat pulldown", "abs", "whatever press", "push-up", "Björn’s press"])("searches: %s", (t) => expect(soundsLikeAQuestion(t)).toBe(false));
});
