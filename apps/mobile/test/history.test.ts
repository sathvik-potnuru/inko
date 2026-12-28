import type { Control } from "@inko/shared";
import { describe, expect, it } from "vitest";
import { answer, summary } from "../src/lib/history";
import type { Workout } from "../src/lib/types";
import { VOICE_TEXT, type ReplyLang } from "../src/lib/voiceText";

/** Wednesday evening. */
const NOW = new Date(2026, 11, 23, 19, 0);
let n = 0;
/** @param daysAgo at 6 in the evening */
function did(daysAgo: number, exerciseId: string, weightKg: number | null = 60, reps = 8, sets = 1): Workout {
  const at = new Date(2026, 11, 23 - daysAgo, 18, 0).toISOString();
  return {
    id: `w${++n}`, name: "W", routineId: null, startedAt: at, endedAt: at, notes: "",
    exercises: [{ id: `e${n}`, exerciseId, restSeconds: 60, notes: "", sets: Array.from({ length: sets }, (_, i) => ({ id: `s${n}-${i}`, type: "normal", weightKg, reps, seconds: null, done: true })) }],
  };
}
const en = VOICE_TEXT.en;
const BENCH = "flat_barbell_bench";

describe("how am I doing", () => {
  const week = (workouts: Workout[], active: Workout | null = null) => summary("week", workouts, active, 4, en, NOW);

  it("welcomes someone with no workouts", () => expect(week([])).toBe(en.summaryNone));

  it("says the days, a record, and a muscle that was left out", () => {
    expect(week([did(0, BENCH, 70), did(1, "lat_pulldown"), did(9, "back_squat"), did(8, BENCH, 60)])).toBe(
      "2 of 4 days this week. New record on Flat barbell bench! You haven't trained legs in 9 days.",
    );
  });

  it("mentions a muscle from the seventh day on, not before", () => {
    expect(week([did(0, BENCH), did(6, "back_squat")])).not.toContain("legs");
    expect(week([did(0, BENCH), did(7, "back_squat")])).toContain("legs in 7 days");
  });

  it("compares volume only with the same part of last week", () => {
    // 480 by now against 240 by last Wednesday. Last Friday's big one isn't counted yet.
    expect(week([did(0, BENCH, 60, 8), did(7, BENCH, 60, 4), did(5, BENCH, 60, 8, 9)])).toContain("100% more volume");
    expect(week([did(0, BENCH, 60, 4), did(7, BENCH, 60, 8)])).not.toContain("volume");
  });

  it("counts the workout still going, but only its ticked sets", () => {
    const active = { ...did(0, BENCH, 60, 8, 3), endedAt: null };
    active.exercises[0]!.sets[2]!.done = false;
    expect(summary("today", [], active, 4, en, NOW)).toBe("2 sets in 1 exercise today.");
  });

  it("is short enough to be spoken in every language", () => {
    const all = [did(0, BENCH, 90), did(7, BENCH, 40), did(20, "back_squat")];
    for (const lang of Object.keys(VOICE_TEXT) as ReplyLang[]) expect(summary("week", all, null, 4, VOICE_TEXT[lang], NOW).length).toBeLessThan(300);
  });
});

describe("questions", () => {
  const ask = (about: "last" | "best" | "count", more: Partial<Extract<Control, { type: "ask" }>> = {}) => ({ type: "ask" as const, about, exercise: null, muscle: null, period: "any" as const, ...more });
  const past = [did(2, BENCH, 60, 8), did(9, "back_squat", 100, 5), did(30, BENCH, 80, 3), did(31, "back_squat", 120, 1), did(300, BENCH, 90, 1)];
  const say = (q: ReturnType<typeof ask>, open: string | null = null, active: Workout | null = null) => answer(q, past, active, open, "kg", en, NOW);

  it("finds the last time, not the set from a minute ago", () => {
    const active = { ...did(0, BENCH, 65), endedAt: null };
    expect(say(ask("last", { exercise: "open" }), BENCH, active)).toEqual({
      ok: true, message: "Flat barbell bench: 60 kg × 8, 2 days ago.", speech: "Flat barbell bench: 60 kilos, 8 reps, 2 days ago.",
    });
    expect(say(ask("last")).message).toBe("Workouts: 2 days ago.");
    expect(say(ask("last", { muscle: "legs" })).message).toBe("Legs: 9 days ago.");
  });

  it("finds the best in a period", () => {
    expect(say(ask("best", { exercise: BENCH })).message).toContain("90 kg × 1");
    expect(say(ask("best", { exercise: BENCH, period: "last_month" })).message).toContain("80 kg × 3");
    expect(say(ask("best", { exercise: "back_squat", period: 12 })).message).toContain("100 kg × 5");
  });

  it("counts training days", () => {
    expect(say(ask("count", { period: "month" })).message).toBe("Workouts: 2 times.");
    expect(say(ask("count", { exercise: BENCH })).message).toBe("Flat barbell bench: 3 times.");
    expect(say(ask("count", { period: "week" })).message).toBe("Workouts: 1 time.");
  });

  it("says it can't find it instead of guessing", () => {
    expect(say(ask("last", { exercise: "dip" }))).toMatchObject({ ok: false, message: en.nothingFound });
    expect(say(ask("last", { exercise: "open" }), null).ok).toBe(false);
  });

  it("takes a month that hasn't come yet from last year, also in January", () => {
    const january = new Date(2027, 0, 10, 12);
    expect(answer(ask("count", { period: 12 }), past, null, null, "kg", en, january).message).toBe("Workouts: 2 times.");
    expect(answer(ask("count", { period: "last_month" }), past, null, null, "kg", en, january).message).toBe("Workouts: 2 times.");
  });
});
