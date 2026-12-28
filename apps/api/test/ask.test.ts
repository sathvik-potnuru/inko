import { describe, expect, it } from "vitest";
import { CORRECTIONS, EXAMPLES, NEW_EXERCISES, NEXT_SETS, NUMBER_WORDS, OPEN_EXERCISE, UNSEEN_CORRECTIONS } from "../evals/sentences";
import { readAsk } from "../src/actions/ask";

const ask = (about: string, more: object = {}) => ({ type: "ask", about, exercise: null, muscle: null, period: "any", ...more });

describe("repeat", () => {
  it.each(["Repeat.", "same again", "Same set again please", "ek aur same", "Repeat the last set", "One more same set", "same weight, same reps", "सेम सेट फिर से", "रिपीट करो", "वही फिर से", "మళ్ళీ అదే సెట్", "రిపీట్"])("%s", (said) => {
    expect(readAsk(said)).toEqual({ type: "repeat" });
  });
  it.each(["Same weight, 6 reps", "same weight", "Don't repeat", "one more set", "Same exercise 60 kilo", "again", "repeat bench press", "वही वेट 8 रेप्स"])("leaves %s to 105B", (said) => {
    expect(readAsk(said)).toBeNull();
  });
});

describe("questions about past workouts", () => {
  it.each([
    ["When was the last time I did this?", ask("last", { exercise: "open" })],
    ["When did I last do bench press?", ask("last", { exercise: "flat_barbell_bench" })],
    ["When did I last train legs?", ask("last", { muscle: "legs" })],
    ["When was my last workout?", ask("last")],
    ["What was my best squat last month?", ask("best", { exercise: "back_squat", period: "last_month" })],
    ["What's my best on this?", ask("best", { exercise: "open" })],
    ["How many times did I train back in December?", ask("count", { muscle: "back", period: 12 })],
    ["How many times did I train in December?", ask("count", { period: 12 })],
    ["How many days did I go to the gym this month?", ask("count", { period: "month" })],
    ["How many workouts this week?", ask("count", { period: "week" })],
    ["Bench press आखिरी बार कब किया था?", ask("last", { exercise: "flat_barbell_bench" })],
    ["इस महीने कितनी बार जिम गया?", ask("count", { period: "month" })],
    ["मेरा बेस्ट squat क्या है?", ask("best", { exercise: "back_squat" })],
    ["ఈ నెలలో ఎన్నిసార్లు జిమ్ కి వెళ్ళాను?", ask("count", { period: "month" })],
    ["Bench press చివరిసారి ఎప్పుడు చేశాను?", ask("last", { exercise: "flat_barbell_bench" })],
  ])("%s", (said, expected) => {
    expect(readAsk(said)).toEqual(expected);
  });

  it.each([
    "When was the last time I ate pizza?",
    "How many days a week should I train?",
    "Bench 60 kilo 8 reps, my best",
    "Same as last time I did this",
    "Bench press last year, when did I do it",
    "What was my best workout",
    "How many reps?",
    "My best bench or squat, which is higher?",
    "How is my week going?",
  ])("leaves %s to 105B", (said) => {
    expect(readAsk(said)).toBeNull();
  });
});

it("never takes a sentence that logs, fixes or plans", () => {
  const all = [EXAMPLES, CORRECTIONS, NEW_EXERCISES, NEXT_SETS, NUMBER_WORDS, OPEN_EXERCISE, UNSEEN_CORRECTIONS].flat() as { say: string }[];
  expect(all.length).toBeGreaterThan(100);
  expect(all.filter((s) => readAsk(s.say) !== null).map((s) => s.say)).toEqual([]);
});
