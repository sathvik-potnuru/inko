import type { CommandResult, PastQuestion } from "@inko/shared";
import { describe, expect, it } from "vitest";
import { NAME_IT, respond, soundsLikeAQuestion, suggestions, TRY_ANOTHER_TIME, WHAT_TO_ASK } from "../src/lib/ask";
import { lookUp, type AskData } from "../src/lib/askAnswer";
import { inSpan, spanOf } from "../src/lib/history";
import type { Workout } from "../src/lib/types";
import { VOICE_TEXT } from "../src/lib/voiceText";

/** Wednesday evening. */
const NOW = new Date(2026, 11, 23, 19, 0);
const en = VOICE_TEXT.en;
const BENCH = "flat_barbell_bench";
let n = 0;
type Lift = [exerciseId: string, weightKg: number | null, reps: number, sets?: number];
function did(daysAgo: number, ...lifts: Lift[]): Workout {
  const at = (hour: number) => new Date(2026, 11, 23 - daysAgo, hour, 0).toISOString();
  return {
    id: `w${++n}`, name: `Day ${daysAgo}`, routineId: null, startedAt: at(18), endedAt: at(19), notes: "",
    exercises: lifts.map(([exerciseId, weightKg, reps, sets = 1], e) => ({
      id: `e${n}-${e}`, exerciseId, restSeconds: 60, notes: "",
      sets: Array.from({ length: sets }, (_, i) => ({ id: `s${n}-${e}-${i}`, type: "normal" as const, weightKg, reps, seconds: null, done: true })),
    })),
  };
}
const data = (...workouts: Workout[]): AskData => ({ workouts, active: null, weeklyGoal: 4, unit: "kg" });
const LIFTS = data(did(1, ["back_squat", 100, 5, 3], ["leg_press", 150, 10, 2]), did(3, [BENCH, 70, 8, 3]), did(9, [BENCH, 60, 8, 3]), did(35, ["deadlift", 120, 5]));
const ask = (about: PastQuestion["about"], rest: Partial<PastQuestion> = {}, d = LIFTS) => lookUp({ about, exercise: null, muscle: null, period: "any", ...rest }, d, en, NOW);

describe("the days a question is about", () => {
  it.each([
    ["yesterday", "2026-12-22", "2026-12-22"],
    ["week", "2026-12-21", "2026-12-27"],
    ["last_week", "2026-12-14", "2026-12-20"],
    ["last_month", "2026-11-01", "2026-11-31"],
    ["last_year", "2025-01-01", "2025-12-31"],
    ["monday", "2026-12-21", "2026-12-21"],
    ["friday", "2026-12-18", "2026-12-18"],
    // Today is a Wednesday, so "Wednesday" is last week's.
    ["wednesday", "2026-12-16", "2026-12-16"],
    [{ days: 7 }, "2026-12-17", "2026-12-23"],
    [12, "2026-12-01", "2026-12-31"],
    [11, "2026-11-01", "2026-11-31"],
  ] as const)("%o", (period, from, to) => expect(spanOf(period, NOW)).toEqual({ from, to }));

  it("looks at last year for a month that hasn't come yet", () => expect(spanOf(12, new Date(2027, 2, 5, 12)).from).toBe("2026-12-01"));
  it("counts a workout after midnight for the evening before", () => {
    const late = { ...did(0), startedAt: new Date(2026, 11, 23, 1, 0).toISOString() };
    expect(inSpan(spanOf("yesterday", NOW))(late)).toBe(true);
  });
});

describe("answers", () => {
  it("shows what was done yesterday, exercise by exercise", () => {
    const { details, speech } = ask("done", { period: "yesterday" });
    expect(details).toMatchObject({ big: "Day 1", small: "Yesterday" });
    expect(details!.rows.map((r) => [r.title, r.sub])).toEqual([["Back squat", "100 × 5, 100 × 5, 100 × 5 kg"], ["Leg press", "150 × 10, 150 × 10 kg"]]);
    expect(speech).toBe("Back squat, Leg press: yesterday.");
  });

  it("adds up what was lifted last week", () => {
    // 14 to 20 December: two bench days. 70 × 8 × 3 and 60 × 8 × 3.
    expect(ask("volume", { period: "last_week" })).toMatchObject({ message: "Volume: 3,120 kg.", speech: "Volume: 3120 kilos.", details: { big: "3,120 kg", small: "Last week, 14 Dec to 20 Dec" } });
  });

  it("counts one muscle's sets", () => {
    const { details } = ask("sets", { muscle: "chest", period: { days: 30 } });
    expect(details).toMatchObject({ big: "6 sets", small: "Chest · Last 30 days" });
    expect(details!.rows).toMatchObject([{ title: "Flat barbell bench", value: "6 sets" }]);
  });

  it("says how much stronger someone got, by estimated max", () => {
    const { details, message } = ask("progress", { exercise: BENCH });
    expect(message).toBe("Flat barbell bench: Before 76 kg, now 88.7 kg.");
    expect(details).toMatchObject({ big: "+12.7 kg", up: true, line: { points: [76, expect.closeTo(88.67, 2)] } });
  });

  it("doesn't call it progress after one workout", () => expect(ask("progress", { exercise: "back_squat" })).toMatchObject({ ok: false, details: { big: "Too early to say" } }));
  it("isn't green when the weight went down", () => {
    const { details } = ask("progress", { exercise: BENCH }, data(did(1, [BENCH, 60, 8]), did(5, [BENCH, 70, 8])));
    expect(details).toMatchObject({ big: "−12.7 kg", up: false });
  });

  it("finds the best set, and the heaviest lifts when no exercise is named", () => {
    expect(ask("best", { exercise: BENCH })).toMatchObject({ message: "Flat barbell bench: 70 kg × 8, 3 days ago.", details: { big: "70 kg × 8" } });
    expect(ask("best").details!.rows.map((r) => r.title)).toEqual(["Leg press", "Deadlift", "Back squat", "Flat barbell bench"]);
  });

  it("keeps to the time asked about", () => expect(ask("best", { exercise: BENCH, period: { days: 30 } }, data(did(1, [BENCH, 60, 8]), did(40, [BENCH, 90, 8]))).details!.big).toBe("60 kg × 8"));

  it("lists records, and only from the time asked about", () => {
    expect(ask("records", { period: "last_week" }).details).toMatchObject({ big: "3 records", rows: [{ title: "Flat barbell bench" }] });
    expect(ask("records", { period: "last_month" }).details).toMatchObject({ big: "None", rows: [] });
  });

  it("says which muscle waited longest", () => {
    const { details, message } = ask("neglected");
    expect(details!.big).toBe("Back");
    expect(message).toBe("Back: 35 days ago.");
    expect(details!.rows.map((r) => [r.title, r.value])).toContainEqual(["Core", "Not yet"]);
  });

  it("answers about last week, not this one, when last week was asked", () => expect(ask("summary", { period: "last_week" }).details).toMatchObject({ big: "2 days", small: "Last week, 14 Dec to 20 Dec" }));
  it("still answers when this week is empty", () => expect(ask("summary", { period: "week" }, data(did(5, [BENCH, 60, 8])))).toMatchObject({ ok: true, details: { big: "0 of 4 days", rowsTitle: "Last time" } }));
  it("gives this week's summary with its workouts", () => expect(ask("summary").details).toMatchObject({ big: "1 of 4 days", note: expect.stringContaining("1 of 4 days this week"), rows: [{ title: "Day 1" }] }));

  it("shows the last one when there's nothing in that time", () => {
    expect(ask("volume", { muscle: "chest", period: "yesterday" })).toMatchObject({ ok: false, message: en.nothingFound, details: { big: "None", rowsTitle: "Last time", rows: [{ title: "Day 3" }] } });
  });

  const EVERY = ["done", "last", "best", "count", "sets", "volume", "progress", "records", "neglected", "summary"] as const;
  it.each(EVERY)("%s works with nothing, one bodyweight set, and pounds", (about) => {
    for (const d of [data(), data(did(2, ["push_up", null, 12])), { ...LIFTS, unit: "lb" as const }]) {
      for (const rest of [{}, { exercise: "push_up" }, { muscle: "chest" as const }, { period: "today" as const }]) {
        const { message, details } = ask(about, rest, d);
        expect(message).not.toBe("");
        expect(JSON.stringify(details)).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });
});

describe("examples", () => {
  const labels = (d: AskData) => suggestions(d, en, NOW).map((q) => q.label);
  it("offers none before the first workout", () => expect(labels(data())).toEqual([]));
  it("uses the exercise done most and the muscle that waited longest", () => {
    expect(labels(LIFTS)).toEqual(["How am I doing this week?", "Show my last workout", "Is my flat barbell bench improving?", "When did I last train back?", "How much did I lift this month?"]);
  });
  it("leaves out what has no answer", () => expect(labels(data(did(40, ["push_up", null, 12])))).toEqual(["How am I doing this week?", "Show my last workout", "When did I last train chest?"]));
});

describe("what the server says", () => {
  const heard = (part: Partial<CommandResult>) => respond({ id: "i", transcript: "t", lang: null, actions: [], question: null, timings_ms: { stt: 0, llm: 0 }, ...part }, LIFTS, en, NOW);
  it("looks up what was asked", () => expect(heard({ asked: { about: "count", exercise: null, muscle: null, period: "week" } }).details!.big).toBe("1 day"));
  it("says why it can't", () => {
    expect(heard({ question: "off_topic" }).message).toBe(WHAT_TO_ASK);
    expect(heard({ question: "unclear" }).message).toBe(TRY_ANOTHER_TIME);
    expect(heard({ question: "which_exercise" }).message).toBe(NAME_IT);
  });
});

describe("search or question", () => {
  it.each(["how am I doing", "What was my best squat", "bench last month?", "मेरा बेस्ट bench", "నా బెస్ట్ squat"])("asks Inko: %s", (t) => expect(soundsLikeAQuestion(t)).toBe(true));
  it.each(["bench", "lat pulldown", "abs", "whatever press", "push-up", "Björn’s press"])("searches: %s", (t) => expect(soundsLikeAQuestion(t)).toBe(false));
});
