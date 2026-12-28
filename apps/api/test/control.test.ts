import { afterEach, describe, expect, it, vi } from "vitest";
import { EXAMPLES, CORRECTIONS, NEW_EXERCISES, NEXT_SETS, NUMBER_WORDS, OPEN_EXERCISE, UNSEEN_CORRECTIONS } from "../evals/sentences";
import { mentionsRest, readControl } from "../src/actions/control";
import app from "../src/index";

const skip = { type: "rest", do: "skip" };
const change = (seconds: number) => ({ type: "rest", do: "change", seconds });
const start = (seconds: number | null) => ({ type: "rest", do: "start", seconds });
const go = (to: string) => ({ type: "go", to });

describe("commands it reads", () => {
  it.each([
    ["Skip rest.", skip],
    ["Okay, stop the rest", skip],
    ["rest khatam karo", skip],
    ["Complete the rest.", skip],
    ["rest is completed", skip],
    ["enough rest", skip],
    ["रेस्ट पूरा करो", skip],
    ["रेस्ट हटाना है", skip],
    ["remove the rest", skip],
    ["రెస్ట్ పూర్తి చెయ్యి", skip],
    ["रेस्ट स्किप करो।", skip],
    ["रेस्ट ख़त्म कर दो", skip],
    ["రెస్ట్ ఆపు", skip],
    ["Rest skip చెయ్యి", skip],
    ["Add 30 seconds", change(30)],
    ["30 more seconds please", change(30)],
    ["add forty five seconds", change(45)],
    ["one more minute", change(60)],
    ["Give me another minute", change(60)],
    ["add one minute thirty seconds", change(90)],
    ["30 second aur do", change(30)],
    ["तीस सेकंड और", change(30)],
    ["३० सेकंड और दो", change(30)],
    ["ఇంకో 30 సెకన్లు", change(30)],
    ["more rest", change(15)],
    ["15 seconds less", change(-15)],
    ["रेस्ट 15 सेकंड कम करो", change(-15)],
    ["start rest", start(null)],
    ["Rest for 2 minutes", start(120)],
    ["do minute rest", start(120)],
    ["No, start the rest for 35 seconds.", start(35)],
    ["No start the rest for 35 seconds", start(35)],
    ["Set the rest to 35 seconds", start(35)],
    ["I think I should start a rest of about 40 seconds", start(40)],
    ["Reduce the rest to 20 seconds", start(20)],
    ["Increase the rest to 2 minutes", start(120)],
    ["Reduce the rest by 20 seconds", change(-20)],
    ["Can you please skip this rest", skip],
    ["I'm ready, skip the rest", skip],
    ["No, add 30 seconds", change(30)],
    ["नहीं, रेस्ट 35 सेकंड शुरू करो", start(35)],
    ["I'll take more rest", change(15)],
    ["Take me to the next exercise", go("next")],
    ["Next exercise", go("next")],
    ["go to the next exercise.", go("next")],
    ["Next", go("next")],
    ["agla exercise", go("next")],
    ["अगली एक्सरसाइज़ पे जाओ", go("next")],
    ["తర్వాతి ఎక్సర్\u200cసైజ్", go("next")],
    ["previous exercise", go("previous")],
    ["पिछली exercise", go("previous")],
  ])("%s", (said, expected) => expect(readControl(said)).toEqual(expected));
});

describe("sentences it leaves to 105B", () => {
  it.each([
    "Don't skip rest",
    "No skip rest",
    "रेस्ट स्किप मत करो",
    "When does the rest end",
    "How much rest is left",
    "Complete the rest of my workout",
    "Set 2, rest 60 seconds",
    "30 seconds rest, actually 45 seconds",
    "Skip the rest and start squats",
    "No, 10 reps",
    "Complete the rest of my sets",
    "Skip rest, bench 60 kilo 8 reps",
    "Next exercise, squat 80 kilo 5 reps",
    "Next set 60 kilo, 8 reps",
    "10 more reps",
    "One more set",
    "Plank 60 seconds",
    "60 seconds",
    "add 10",
    "add 1:30",
    "add 30, 45 seconds",
    "add 500 minutes",
    "last exercise",
    "back exercise",
    "rest",
    "do",
    "",
  ])("%s", (said) => expect(readControl(said)).toBeNull());

  it("never takes one of our test sentences about sets", () => {
    const all = [EXAMPLES, CORRECTIONS, NEW_EXERCISES, NEXT_SETS, NUMBER_WORDS, OPEN_EXERCISE, UNSEEN_CORRECTIONS].flat();
    expect(all.length).toBeGreaterThan(100);
    expect(all.filter((e) => readControl(e.say)).map((e) => e.say)).toEqual([]);
  });
});

afterEach(() => vi.unstubAllGlobals());

it("answers after Saaras, without asking 105B", async () => {
  const sarvam = vi.fn(async (_url: string) => Response.json({ transcript: "Skip rest", language_code: "en-IN" }));
  vi.stubGlobal("fetch", sarvam);
  const body = new FormData();
  body.append("id", "5f0c0f0e-6f0a-4c1e-9d55-0b7c2f1f9a10");
  body.append("audio", new Blob(["fake audio"], { type: "audio/webm" }), "clip.webm");
  const response = await app.request("/v1/commands", { method: "POST", body }, { SARVAM_API_KEY: "test-key", DEV_SKIP_LOGIN: "1" });
  expect(await response.json()).toMatchObject({ transcript: "Skip rest", actions: [], question: null, control: skip });
  expect(sarvam.mock.calls.map(([url]) => url.split("/").at(-1))).toEqual(["speech-to-text"]);
});

it.each([
  ["I am tired of this rest", true],
  ["Don't skip rest", true],
  ["यह रेस्ट नहीं चाहिए", true],
  ["Complete the rest of my sets", false],
  ["Rest, then bench 60 kilo", false],
  ["What's the weather", false],
])("knows if a sentence is about the timer: %s", (said, expected) => expect(mentionsRest(said)).toBe(expected));

/** Sends typed text, with 105B answering with this tool. */
async function ask(text: string, name: string, args: object) {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ choices: [{ message: { tool_calls: [{ function: { name, arguments: JSON.stringify(args) } }] } }] })));
  const body = new FormData();
  body.append("id", "5f0c0f0e-6f0a-4c1e-9d55-0b7c2f1f9a10");
  body.append("text", text);
  body.append("double_check", "off");
  const response = await app.request("/v1/commands", { method: "POST", body }, { SARVAM_API_KEY: "test-key", DEV_SKIP_LOGIN: "1" });
  return response.json();
}

it("says what works when 105B took a rest command for a goal", async () => {
  const goal = { kind: "day_sets", exercise_id: null, target: 1 };
  expect(await ask("I am tired of this rest", "set_goal", goal)).toMatchObject({ actions: [], question: "unclear", hint: "rest" });
  // An undo here would remove the last set.
  expect(await ask("Get rid of this rest", "undo_last", {})).toMatchObject({ actions: [], hint: "rest" });
  expect(await ask("Undo", "undo_last", {})).toMatchObject({ actions: [{ type: "undo_last" }] });
  expect(await ask("What's the weather", "ask_user", { reason: "off_topic" })).not.toHaveProperty("hint");
});
