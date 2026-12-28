import type { Action, LogSets, SetGroup } from "@inko/shared";
import { describe, expect, it, vi } from "vitest";
import type { Workout, WorkoutSet } from "../src/lib/types";
import { replyLanguage } from "../src/lib/voiceText";
import { applyVoice, repeatLast, undoVoice, voiceContext, type VoiceEntry } from "../src/lib/voice";

// expo-crypto needs a phone, so tests use simple ids.
let nextId = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `new${++nextId}` }));

const SETTINGS = { unit: "kg", defaultRestSeconds: 90 } as const;

const set = (id: string, patch: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id, type: "normal", weightKg: null, reps: 8, seconds: null, done: false, ...patch,
});

/** A routine just started: three bench rows with 8 reps planned and no weight. */
const push = (sets = [set("a"), set("b"), set("c")]): Workout => ({
  id: "w1", name: "Push 1", routineId: null, startedAt: "2026-12-26T10:00:00.000Z", endedAt: null, notes: "",
  exercises: [{ id: "bench", exerciseId: "flat_barbell_bench", restSeconds: 30, notes: "", sets }],
});

const group = (patch: Partial<SetGroup> = {}): SetGroup => ({ sets: 1, reps: null, weight_kg: null, ...patch });
const said = (groups: SetGroup[], patch: Partial<LogSets> = {}): LogSets => ({
  type: "log_sets", exercise_id: "flat_barbell_bench", mode: "add", groups, ...patch,
});
const fix = (patch: object): Action => ({
  type: "fix_last", which: "all", exercise_id: null, sets: null, reps: null, weight_kg: null, ...patch,
});

/** Applies a sentence that should work. */
function ok(workout: Workout, history: VoiceEntry[], ...actions: Action[]) {
  const result = applyVoice(workout, history, actions, SETTINGS);
  if (!result.ok) throw new Error(result.message);
  return result;
}
const rows = (w: Workout, i = 0) => w.exercises[i]!.sets.map((s) => [s.weightKg, s.reps, s.done]);

describe("logging", () => {
  it("fills and ticks the next free row", () => {
    const one = ok(push(), [], said([group({ reps: 8, weight_kg: 60 })]));
    expect(rows(one.workout)).toEqual([[60, 8, true], [null, 8, false], [null, 8, false]]);
    expect(one.message).toBe("Flat barbell bench, 60 kg × 8. Set 1.");
    expect(one.restSeconds).toBe(30);

    const two = ok(one.workout, one.history, said([group({ reps: 6, weight_kg: 65 })]));
    expect(rows(two.workout)[1]).toEqual([65, 6, true]);
    expect(two.message).toContain("Set 2.");
  });

  it("uses the goal's weight when none was said, and keeps the goal", () => {
    const goal = { weightKg: 40, reps: 10, seconds: null };
    const result = ok(push([set("a", { goal })]), [], said([group({ reps: 7 })]));
    expect(result.workout.exercises[0]!.sets[0]).toMatchObject({ weightKg: 40, reps: 7, done: true, goal });
  });

  it("never ticks a set with planned reps the person didn't say", () => {
    const result = ok(push(), [], said([group({ weight_kg: 60 })]));
    expect(rows(result.workout)[0]).toEqual([60, 8, false]);
    expect(result.asking).toBe(true);
    expect(result.restSeconds).toBe(0);
  });

  it("ticks the waiting set when the person answers", () => {
    const asked = ok(push(), [], said([group({ weight_kg: 60 })]));
    expect(voiceContext(asked.workout, asked.history).inko_just_asked).toBe("reps");
    const answered = ok(asked.workout, asked.history, fix({ reps: 10 }));
    expect(rows(answered.workout)[0]).toEqual([60, 10, true]);
    expect(answered.asking).toBe(false);
    expect(answered.restSeconds).toBe(30);
  });

  it("puts several sets in different rows, even without reps, and adds rows when needed", () => {
    const { workout } = ok(push(), [], said([group({ sets: 4, weight_kg: 60 })]));
    expect(rows(workout)).toEqual([[60, 8, false], [60, 8, false], [60, 8, false], [60, null, false]]);
    const pyramid = ok(push(), [], said([10, 8, 6].map((reps) => group({ reps, weight_kg: 60 }))));
    expect(rows(pyramid.workout)).toEqual([[60, 10, true], [60, 8, true], [60, 6, true]]);
  });

  it("adds an exercise that isn't in the workout, and skips warm-up rows", () => {
    const added = ok(push(), [], said([group({ reps: 5, weight_kg: 80 })], { exercise_id: "back_squat" }));
    expect(added.workout.exercises[1]).toMatchObject({ exerciseId: "back_squat", restSeconds: 90 });
    const warm = ok(push([set("w", { type: "warmup" }), set("a")]), [], said([group({ reps: 5, weight_kg: 80 })]));
    expect(rows(warm.workout)).toEqual([[null, 8, false], [80, 5, true]]);
  });

  it("treats a day total as the final count", () => {
    const two = push([set("a", { done: true }), set("b", { done: true }), set("c")]);
    const total = (sets: number) => applyVoice(two, [], [said([group({ sets, reps: 8, weight_kg: 60 })], { mode: "day_total" })], SETTINGS);
    const four = total(4);
    expect(four.ok && rows(four.workout).filter(([, , done]) => done)).toHaveLength(4);
    expect(total(2)).toMatchObject({ ok: false });
    expect(total(1)).toMatchObject({ ok: false });
  });

  it("saves nothing if one part of the sentence can't be done", () => {
    const start = push();
    const result = applyVoice(start, [], [said([group({ reps: 8 })]), said([group()], { exercise_id: "plank" })], SETTINGS);
    expect(result).toMatchObject({ ok: false });
    expect(start).toEqual(push());
  });

  it("says so when a weight can't be kept", () => {
    const result = ok(push(), [], said([group({ reps: 20, weight_kg: 10 })], { exercise_id: "push_up" }));
    expect(rows(result.workout, 1)).toEqual([[null, 20, true]]);
    expect(result.message).toContain("weight isn't saved");
  });
});

describe("asking for a missing weight", () => {
  const PULL_UPS = { exercise_id: "pull_up" };

  it("asks, and ticks the set only after the answer", () => {
    const asked = ok(push(), [], said([group({ reps: 10 })]));
    expect(rows(asked.workout)[0]).toEqual([null, 10, false]);
    expect(asked).toMatchObject({ asking: true, restSeconds: 0, message: "Flat barbell bench, 10 reps. How many kilos?" });
    expect(voiceContext(asked.workout, asked.history).inko_just_asked).toBe("weight");

    const answered = ok(asked.workout, asked.history, fix({ weight_kg: 60 }));
    expect(rows(answered.workout)[0]).toEqual([60, 10, true]);
    expect(answered).toMatchObject({ asking: false, restSeconds: 30, message: "Okay. Flat barbell bench, 60 kg × 10. Set 1." });
  });

  it("asks for the reps, then the weight, when only the exercise was said", () => {
    const first = ok(push(), [], said([group()]));
    expect(first.message).toContain("How many reps?");
    const second = ok(first.workout, first.history, fix({ reps: 9 }));
    expect(second.message).toContain("How many kilos?");
    expect(rows(ok(second.workout, second.history, fix({ weight_kg: 50 })).workout)[0]).toEqual([50, 9, true]);
  });

  it("doesn't ask when the row or its goal has a weight, or for exercises done without one", () => {
    const goal = { weightKg: 40, reps: 10, seconds: null };
    for (const patch of [{ weightKg: 40 }, { goal }]) expect(ok(push([set("a", patch)]), [], said([group({ reps: 8 })])).asking).toBe(false);
    for (const exercise_id of ["pull_up", "push_up", "dip"]) expect(ok(push(), [], said([group({ reps: 8 })], { exercise_id })).asking).toBe(false);
  });

  it("gives the answer to the exercise that lacks it", () => {
    const asked = ok(push(), [], said([group({ reps: 8 })]), said([group({ reps: 10 })], PULL_UPS));
    expect(asked.message).toContain("Flat barbell bench: How many kilos?");
    const { workout } = ok(asked.workout, asked.history, fix({ weight_kg: 60 }));
    expect(rows(workout)[0]).toEqual([60, 8, true]);
    expect(rows(workout, 1)[0]).toEqual([null, 10, true]);
  });

  it("fills every set that waits, and undo asks again", () => {
    const asked = ok(push(), [], said([group({ reps: 10 }), group({ reps: 8 })]));
    const answered = ok(asked.workout, asked.history, fix({ weight_kg: 60 }));
    expect(rows(answered.workout).slice(0, 2)).toEqual([[60, 10, true], [60, 8, true]]);
    expect(ok(answered.workout, answered.history, { type: "undo_last" })).toMatchObject({ asking: true, workout: asked.workout });
  });

  it("asks in pounds for people who use them", () => {
    expect(applyVoice(push(), [], [said([group({ reps: 8 })])], { ...SETTINGS, unit: "lb" }).message).toContain("How many pounds?");
  });
});

describe("what the server is told", () => {
  /** The person typed the number and ticked the first set, instead of answering. */
  const byHand = (w: Workout, patch: Partial<WorkoutSet>): Workout => ({
    ...w,
    exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.map((x, i) => (i === 0 ? { ...x, ...patch } : x)) })),
  });

  it("stops waiting once the set was finished by hand, so the next set doesn't replace it", () => {
    const noReps = ok(push(), [], said([group({ weight_kg: 12 })]));
    const done = byHand(noReps.workout, { reps: 8, done: true });
    expect(voiceContext(done, noReps.history).inko_just_asked).toBeNull();

    const noWeight = ok(push(), [], said([group({ reps: 8 })]));
    expect(voiceContext(byHand(noWeight.workout, { weightKg: 12, done: true }), noWeight.history).inko_just_asked).toBeNull();
    expect(voiceContext(byHand(noWeight.workout, { weightKg: 12 }), noWeight.history).inko_just_asked).toBeNull();
  });

  it("leaves a set ticked by hand alone when the others get their reps", () => {
    const asked = ok(push(), [], said([group({ sets: 2, weight_kg: 12 })]));
    const { workout } = ok(byHand(asked.workout, { reps: 8, done: true }), asked.history, fix({ reps: 6 }));
    expect(rows(workout).slice(0, 2)).toEqual([[12, 8, true], [12, 6, true]]);
  });

  it("includes the open exercise and the unit", () => {
    expect(voiceContext(push(), [], "incline_dumbbell_press", "lb")).toMatchObject({ open_exercise: "incline_dumbbell_press", unit: "lb" });
    expect(voiceContext(push(), [], "custom_1").open_exercise).toBe("custom");
    expect(voiceContext(push(), []).open_exercise).toBeNull();
  });
});

describe("fixing and undoing", () => {
  const start = () => ok(push(), [], said([group({ sets: 2, reps: 8, weight_kg: 60 })]));

  it("fixes every set from the last sentence, or only the last one", () => {
    const { workout, history } = start();
    expect(rows(ok(workout, history, fix({ reps: 10 })).workout)).toEqual([[60, 10, true], [60, 10, true], [null, 8, false]]);
    expect(rows(ok(workout, history, fix({ which: "last_set", weight_kg: 70 })).workout)[0]).toEqual([60, 8, true]);
  });

  it("changes the number of sets, and undo brings back the original", () => {
    const { workout, history } = start();
    const more = ok(workout, history, fix({ sets: 3 }));
    expect(rows(more.workout)).toHaveLength(4);
    const fewer = ok(workout, history, fix({ sets: 1, reps: 5 }));
    expect(rows(fewer.workout)).toEqual([[60, 5, true], [null, 8, false]]);
    expect(ok(fewer.workout, fewer.history, { type: "undo_last" }).workout).toEqual(workout);
    expect(ok(more.workout, more.history, { type: "undo_last" }).workout).toEqual(workout);
  });

  it("undoes one sentence at a time, back to the planned routine", () => {
    const one = start();
    const two = ok(one.workout, one.history, said([group({ reps: 5 })], { exercise_id: "back_squat" }));
    const back = undoVoice(two.workout, two.history);
    if (!back.ok) throw new Error(back.message);
    expect(back.workout).toEqual(one.workout);
    const start0 = undoVoice(back.workout, back.history);
    expect(start0.ok && start0.workout).toEqual(push());
    expect(applyVoice(push(), [], [{ type: "undo_last" }], SETTINGS)).toMatchObject({ ok: false });
  });

  it("says what undo really did", () => {
    const { workout, history } = start();
    const fixed = ok(workout, history, fix({ reps: 10 }));
    expect(ok(fixed.workout, fixed.history, { type: "undo_last" }).message).toMatch(/^Changed back/);

    const asked = ok(push(), [], said([group({ weight_kg: 70 })]));
    const answered = ok(asked.workout, asked.history, fix({ reps: 6 }));
    const back = ok(answered.workout, answered.history, { type: "undo_last" });
    expect(back.asking).toBe(true);
    expect(back.message).toContain("How many reps?");
    expect(ok(back.workout, back.history, { type: "undo_last" }).workout).toEqual(push());
  });

  it("keeps edits made by hand in other sets", () => {
    const { workout, history } = start();
    const bench = workout.exercises[0]!;
    const edited = { ...workout, exercises: [{ ...bench, sets: bench.sets.map((s) => (s.id === "c" ? { ...s, weightKg: 99, done: true } : s)) }] };
    const back = undoVoice(edited, history);
    expect(back.ok && rows(back.workout)[2]).toEqual([99, 8, true]);
  });

  it("never touches another workout's sets", () => {
    const { history } = start();
    const other = { ...push(), id: "w2" };
    expect(undoVoice(other, history)).toMatchObject({ ok: false });
    expect(voiceContext(other, history).last_command).toBeNull();
  });
});

it("still tells the server about the last set after the rest, or on the next exercise", () => {
  // "No, 10 reps" and "no, incline bench" often come late. The server makes sure that
  // numbers alone are a new set, so the last one is safe.
  const set1 = ok(push(), [], said([group({ reps: 8, weight_kg: 60 })]));
  expect(voiceContext(set1.workout, set1.history, "overhead_press").last_command).toEqual({ exercise_id: "flat_barbell_bench", sets_added: 1 });
  const set2 = ok(set1.workout, set1.history, said([group({ reps: 8, weight_kg: 12 })]));
  expect(rows(set2.workout)).toEqual([[60, 8, true], [12, 8, true], [null, 8, false]]);
});

describe("goals by voice", () => {
  const week: Action = { type: "set_goal", kind: "week_days", exercise_id: null, target: 5 };
  const squats = (target: number, exercise_id = "back_squat"): Action => ({ type: "set_goal", kind: "day_sets", exercise_id, target });

  it("changes the weekly goal, and undo brings the old one back", () => {
    const result = applyVoice(push(), [], [week], { ...SETTINGS, weeklyGoal: 4 });
    expect(result).toMatchObject({ ok: true, weeklyGoal: 5, message: "Your goal is now 5 days a week." });
    if (!result.ok) return;
    expect(undoVoice(result.workout, result.history)).toMatchObject({ ok: true, weeklyGoal: 4, canUndo: false });
  });

  it("makes room for the sets, and undo takes them away again", () => {
    const added = ok(push(), [], squats(5));
    expect(rows(added.workout, 1)).toEqual(Array(5).fill([null, null, false]));
    expect(undoVoice(added.workout, added.history)).toMatchObject({ workout: push() });
    expect(rows(ok(push(), [], squats(5, "flat_barbell_bench")).workout)).toHaveLength(5);
    const fewer = ok(push(), [], squats(2, "flat_barbell_bench"));
    expect(rows(fewer.workout)).toHaveLength(2);
    expect(undoVoice(fewer.workout, fewer.history)).toMatchObject({ workout: push() });
  });

  it("never removes a finished set", () => {
    const done = push([set("a", { done: true }), set("b", { done: true }), set("c")]);
    expect(applyVoice(done, [], [squats(1, "flat_barbell_bench")], SETTINGS)).toMatchObject({ ok: false });
    expect(rows(ok(done, [], squats(3, "flat_barbell_bench")).workout)).toHaveLength(3);
  });

  it("isn't what a later correction changes", () => {
    const logged = ok(push(), [], said([group({ reps: 8, weight_kg: 60 })]));
    const goal = ok(logged.workout, logged.history, squats(5));
    expect(voiceContext(goal.workout, goal.history).last_command).toEqual({ exercise_id: "flat_barbell_bench", sets_added: 1 });
    expect(rows(ok(goal.workout, goal.history, fix({ reps: 10 })).workout)[0]).toEqual([60, 10, true]);
  });
});

describe("repeat", () => {
  const again = (w: Workout, h: VoiceEntry[] = [], open: string | null = "flat_barbell_bench") => repeatLast(w, h, open, SETTINGS);

  it("logs the last finished set again, and undo removes it", () => {
    const one = push([set("a", { weightKg: 60, reps: 8, done: true }), set("b", { reps: 10 })]);
    const two = again(one);
    expect(two).toMatchObject({ ok: true, message: "Flat barbell bench, 60 kg × 8. Set 2.", restSeconds: 30 });
    if (!two.ok) return;
    expect(rows(two.workout)).toEqual([[60, 8, true], [60, 8, true]]);
    expect(undoVoice(two.workout, two.history)).toMatchObject({ workout: one });
    const three = again(two.workout, two.history);
    expect(three.ok && rows(three.workout)).toHaveLength(3);
  });

  it("means the exercise just finished after the page turned", () => {
    const logged = ok(push([set("a")]), [], said([group({ reps: 8, weight_kg: 60 })]));
    const both = { ...logged.workout, exercises: [...logged.workout.exercises, { id: "dip", exerciseId: "dip", restSeconds: 30, notes: "", sets: [set("d")] }] };
    const next = again(both, logged.history, "dip");
    expect(next.ok && rows(next.workout, 0)).toHaveLength(2);
    // By touch there is no voice history.
    const tapped = again(both, [], "dip");
    expect(tapped.ok && rows(tapped.workout, 0)).toHaveLength(2);
  });

  it("works for a time and for the person's own exercise, which the server never hears about", () => {
    const w = push([set("a", { reps: null, seconds: 60, done: true })]);
    const mine = { ...w, exercises: [{ ...w.exercises[0]!, exerciseId: "custom_1" }] };
    const result = again(mine, [], "custom_1");
    expect(result.message).toContain("60s");
    expect(result.ok && voiceContext(result.workout, result.history).last_command).toBeNull();
  });

  it("says so when nothing is done yet", () => {
    expect(again(push())).toMatchObject({ ok: false, message: "There's no finished set to repeat yet." });
  });
});

describe("reply language", () => {
  it("follows the language that was spoken", () => {
    expect(replyLanguage("te-IN", "Okay, dips workout చేశాను")).toBe("te");
    expect(replyLanguage("en-IN", "Okay, dips workout చేశాను")).toBe("te");
    expect(replyLanguage("hi-IN", "Bench 60 kilo, 8 reps ho gaye")).toBe("hi");
    expect(replyLanguage(null, "नहीं, 10 reps")).toBe("hi");
    expect(replyLanguage("en-IN", "Bench 60 kilo, 8 reps")).toBe("en");
    expect(replyLanguage("ta-IN", "Bench 60 kilo")).toBe("en");
    expect(replyLanguage("mr-IN", "बेंच 60 kilo")).toBe("mr");
    // Marathi and Hindi share letters, so Marathi goes on until Sarvam hears Hindi.
    expect(replyLanguage(null, "10 reps झाले", "mr")).toBe("mr");
    expect(replyLanguage("hi-IN", "10 reps हुए", "mr")).toBe("hi");
    expect(replyLanguage("hi-IN", "৮ reps হয়েছে।")).toBe("bn");
    expect(replyLanguage("od-IN", "8 reps ହେଲା")).toBe("or");
  });

  // What Saaras really wrote and detected for spoken clips on 26 Dec.
  it.each([
    ["en-IN", "8 reps."],
    ["en-IN", "Bench, 60 Kilo, 8REPS"],
    ["en-IN", "A Reps"],
    ["en-IN", "Last DiTisei"], // Telugu: "last ది తీసెయ్యి"
    [null, "undo"],
    ["ta-IN", "Bench 60 kg"],
  ])("keeps the language of the conversation when a sentence doesn't show one: %s %s", (detected, words) => {
    expect(replyLanguage(detected, words, "hi")).toBe("hi");
    expect(replyLanguage(detected, words, "te")).toBe("te");
    expect(replyLanguage(detected, words, "en")).toBe("en");
    expect(replyLanguage(detected, words)).toBe("en");
  });

  it.each([
    ["en-IN", "I did 3 sets of squats.", "en"],
    ["en-IN", "Bench press 60 kilos for 8 reps.", "en"],
    ["en-IN", "No, it was 10 reps.", "en"],
    ["en-IN", "Remove the last one.", "en"],
    ["hi-IN", "8.", "hi"],
    ["hi-IN", "Bench 60 kg 8 reps.", "hi"],
    ["te-IN", "8 reps.", "te"],
    ["te-IN", "Last-ది తీసేయి.", "te"],
    ["ta-IN", "Bench 60 kilo, 8 reps பண்ணேன்", "ta"],
    ["en-IN", "ಇದು ಅಲ್ಲ, incline bench", "kn"],
    ["ml-IN", "ഇത് അല്ല", "ml"],
    ["mr-IN", "हे नाही", "mr"],
    ["bn-IN", "এটা না।", "bn"],
    ["gu-IN", "આ નહીં", "gu"],
    ["pa-IN", "ਇਹ ਨਹੀਂ।", "pa"],
    ["od-IN", "ଏହା ନୁହେଁ।", "or"],
  ])("switches as soon as a sentence shows its language: %s %s", (detected, words, expected) => {
    for (const before of ["en", "hi", "te", null] as const) expect(replyLanguage(detected, words, before)).toBe(expected);
  });

  it("doesn't take Marathi for Hindi in the middle of a talk", () => {
    expect(replyLanguage(null, "10 reps झाले", "mr")).toBe("mr");
    expect(replyLanguage("hi-IN", "10 reps हो गए", "mr")).toBe("hi");
  });

  it("asks for the reps in that language", () => {
    const ask = (lang: "en" | "hi" | "te") => applyVoice(push(), [], [said([group({ weight_kg: 60 })])], SETTINGS, lang).message;
    expect(ask("en")).toContain("How many reps?");
    expect(ask("hi")).toContain("कितने reps थे?");
    expect(ask("te")).toContain("ఎన్ని reps చేశావు?");
  });
});

describe("what Inko says aloud", () => {
  const speech = (groups: SetGroup[], lang: "en" | "hi" | "te" = "en", unit: "kg" | "lb" = "kg") =>
    applyVoice(push(), [], [said(groups)], { ...SETTINGS, unit }, lang).speech;

  it.each([
    ["one set", [group({ reps: 8, weight_kg: 62.5 })], "Flat barbell bench, 62.5 kilos, 8 reps. Set 1."],
    ["one kilo and one rep", [group({ reps: 1, weight_kg: 1 })], "Flat barbell bench, 1 kilo, 1 rep. Set 1."],
    ["equal sets", [group({ sets: 3, reps: 8, weight_kg: 60 })], "Flat barbell bench, 3 sets, 60 kilos, 8 reps. 3 sets done."],
    ["different sets", [group({ reps: 10, weight_kg: 60 }), group({ reps: 8, weight_kg: 60 })], "Flat barbell bench, 60 kilos, 10 reps, 60 kilos, 8 reps. 2 sets done."],
    ["missing reps", [group({ weight_kg: 60 })], "Flat barbell bench, 60 kilos. How many reps?"],
  ])("%s", (_name, groups, expected) => {
    expect(speech(groups)).toBe(expected);
  });

  it("uses the person's language and unit", () => {
    expect(speech([group({ weight_kg: 60 })], "hi")).toBe("Flat barbell bench, 60 किलो. कितने reps थे?");
    expect(speech([group({ weight_kg: 60 })], "te")).toBe("Flat barbell bench, 60 కిలోలు. ఎన్ని reps చేశావు?");
    expect(speech([group({ reps: 5, weight_kg: 61.23 })], "en", "lb")).toBe("Flat barbell bench, 135 pounds, 5 reps. Set 1.");
  });

  it("always has the same numbers as the screen, without symbols Bulbul misreads", () => {
    const first = ok(push(), [], said([group({ sets: 2, reps: 8, weight_kg: 60 })]));
    const replies = [
      first,
      ok(first.workout, first.history, fix({ reps: 10 })),
      ok(first.workout, first.history, fix({ sets: 3, weight_kg: 65 })),
      ok(first.workout, first.history, { type: "undo_last" }),
      applyVoice(push(), [], [said([group({ sets: 3 })], { exercise_id: "plank" })], SETTINGS),
    ];
    const numbers = (text: string) => text.match(/\d+(\.\d+)?/g) ?? [];
    for (const { message, speech } of replies) {
      expect(numbers(speech)).toEqual(numbers(message));
      expect(speech).not.toMatch(/×|\bkg\b|\blb\b/);
    }
  });
});

describe("the wrong exercise", () => {
  const INCLINE = "incline_barbell_bench";
  const bench = said([group({ reps: 8, weight_kg: 60 })]);
  const toIncline = (patch: object = {}) => fix({ exercise_id: INCLINE, ...patch });
  const shape = (w: Workout) => w.exercises.map((e) => [e.exerciseId, e.sets.map((s) => [s.weightKg, s.reps, s.done])]);
  const empty = (): Workout => ({ ...push(), exercises: [] });

  it("moves the set, keeps its numbers, and gives the planned row back", () => {
    const one = ok(push(), [], bench);
    const moved = ok(one.workout, one.history, toIncline());
    expect(shape(moved.workout)).toEqual([
      ["flat_barbell_bench", [[null, 8, false], [null, 8, false], [null, 8, false]]],
      [INCLINE, [[60, 8, true]]],
    ]);
    expect(moved.message).toBe("Changed. Incline barbell bench, 60 kg × 8. Set 1.");
    expect(moved.restSeconds).toBe(0); // The rest from the first time is running already.
  });

  it("puts everything back with one Undo", () => {
    for (const start of [push(), empty()]) {
      const one = ok(start, [], bench);
      const moved = ok(one.workout, one.history, toIncline());
      const back = ok(moved.workout, moved.history, { type: "undo_last" });
      expect(back.workout).toEqual(one.workout);
      expect(back.message).toBe("Changed back: Flat barbell bench.");
      expect(ok(back.workout, back.history, { type: "undo_last" }).workout).toEqual(start);
    }
  });

  it("takes out the wrong exercise if voice added it, but never one the person chose", () => {
    const one = ok(empty(), [], bench);
    expect(shape(ok(one.workout, one.history, toIncline()).workout)).toEqual([[INCLINE, [[60, 8, true]]]]);
    const chosen = ok(push([]), [], bench);
    expect(shape(ok(chosen.workout, chosen.history, toIncline()).workout)).toEqual([["flat_barbell_bench", []], [INCLINE, [[60, 8, true]]]]);
  });

  it("changes a number too, and can be corrected again", () => {
    const one = ok(empty(), [], bench);
    const moved = ok(one.workout, one.history, toIncline({ weight_kg: 50 }));
    expect(shape(moved.workout)).toEqual([[INCLINE, [[50, 8, true]]]]);
    const again = ok(moved.workout, moved.history, fix({ exercise_id: "back_squat" }));
    expect(shape(again.workout)).toEqual([["back_squat", [[50, 8, true]]]]);
    expect(ok(again.workout, again.history, { type: "undo_last" }).workout).toEqual(moved.workout);
  });

  it("moves only what was said last, and all its sets", () => {
    const one = ok(push(), [], bench);
    const two = ok(one.workout, one.history, said([group({ sets: 2, reps: 6, weight_kg: 65 })]));
    expect(shape(ok(two.workout, two.history, toIncline()).workout)).toEqual([
      ["flat_barbell_bench", [[60, 8, true], [null, 8, false], [null, 8, false]]],
      [INCLINE, [[65, 6, true], [65, 6, true]]],
    ]);
  });

  it("still asks for reps nobody said, and doesn't save planned ones", () => {
    const one = ok(push(), [], said([group({ weight_kg: 60 })]));
    const moved = ok(one.workout, one.history, toIncline());
    expect(moved.asking).toBe(true);
    expect(moved.workout.exercises[1]!.sets).toMatchObject([{ weightKg: 60, reps: null, done: false }]);
    const answered = ok(moved.workout, moved.history, fix({ reps: 8 }));
    expect(shape(answered.workout)[1]).toEqual([INCLINE, [[60, 8, true]]]);
  });

  it("asks for a weight the right exercise needs, and drops one it can't have", () => {
    const pushups = ok(empty(), [], said([group({ reps: 12 })], { exercise_id: "push_up" }));
    expect(ok(pushups.workout, pushups.history, toIncline()).message).toContain("How many kilos?");
    const one = ok(empty(), [], bench);
    const moved = ok(one.workout, one.history, fix({ exercise_id: "push_up" }));
    expect(shape(moved.workout)).toEqual([["push_up", [[null, 8, true]]]]);
  });

  it("changes nothing if the right exercise is timed", () => {
    const one = ok(push(), [], bench);
    expect(applyVoice(one.workout, one.history, [fix({ exercise_id: "plank" })], SETTINGS)).toMatchObject({ ok: false });
  });

  it("tells the server when a name alone is the answer", () => {
    const one = ok(push(), [], bench);
    expect(voiceContext(one.workout, one.history, null, "kg", true).inko_just_asked).toBe("exercise");
    expect(voiceContext(push(), [], null, "kg", true).inko_just_asked).toBeNull();
  });
});

describe("asking for what's missing", () => {
  it("stops waiting once the set was ticked by hand", () => {
    const asked = ok(push(), [], said([group({ weight_kg: 12 })]));
    expect(voiceContext(asked.workout, asked.history).inko_just_asked).toBe("reps");
    const typed = structuredClone(asked.workout);
    Object.assign(typed.exercises[0]!.sets[0]!, { reps: 8, done: true });
    expect(voiceContext(typed, asked.history).inko_just_asked).toBeNull();
  });

  it("asks for a missing weight, then ticks the set with the answer", () => {
    const asked = ok(push(), [], said([group({ reps: 8 })]));
    expect(asked).toMatchObject({ asking: true, message: expect.stringContaining("How many kilos?") });
    expect(rows(asked.workout)[0]).toEqual([null, 8, false]);
    expect(voiceContext(asked.workout, asked.history).inko_just_asked).toBe("weight");
    const answered = ok(asked.workout, asked.history, fix({ weight_kg: 60 }));
    expect(answered.asking).toBe(false);
    expect(rows(answered.workout)[0]).toEqual([60, 8, true]);
  });

  it("asks in pounds for someone who uses pounds", () => {
    const result = applyVoice(push(), [], [said([group({ reps: 8 })])], { unit: "lb", defaultRestSeconds: 90 });
    expect(result.message).toContain("How many pounds?");
  });

  it("asks for the reps first when both are missing", () => {
    const asked = ok(push(), [], said([group()]));
    expect(asked.message).toContain("How many reps?");
    const reps = ok(asked.workout, asked.history, fix({ reps: 8 }));
    expect(reps).toMatchObject({ asking: true, message: expect.stringContaining("How many kilos?") });
  });

  it("doesn't ask for a weight the row already has, or for pull-ups", () => {
    const planned = ok(push([set("a", { weightKg: 60 })]), [], said([group({ reps: 8 })]));
    expect(planned.asking).toBe(false);
    const pullUps = ok(push(), [], said([group({ reps: 8 })], { exercise_id: "pull_up" }));
    expect(pullUps.asking).toBe(false);
  });
});
