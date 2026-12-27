import { describe, expect, it } from "vitest";
import { checkActions, looksLikeNewSet } from "../src/actions/check";
import { exercisesNamed, withListedNames } from "../src/actions/names";
import { numbersSaid } from "../src/actions/numbers";
import type { RawAction } from "../src/actions/tools";

const log = (group: object, extra: object = {}): RawAction =>
  ({
    type: "log_sets",
    exercise_id: "flat_barbell_bench",
    mode: "add",
    groups: [{ sets: 1, reps: null, weight: null, unit: null, ...group }],
    ...extra,
  }) as RawAction;

/** The first set group after checking, or the question Inko asks instead. */
function checked(raw: RawAction, sentence: string) {
  const { actions, question } = checkActions([raw], sentence);
  return question ?? (actions[0]?.type === "log_sets" ? actions[0].groups[0] : actions[0]);
}

describe("numbersSaid", () => {
  it.each([
    ["Bench 60 kg, 8 reps हो गए।", [60, 8]],
    ["62.5kg", [62.5]],
    ["बेंच ६० किलो", [60]],
    ["৮ reps, ௧௦ kg", [8, 10]],
    ["saath kilo, aath reps", [60, 8]],
    ["साठ किलो, सात रेप्स", [60, 7]],
    ["sixty-two kilo", [62]],
    ["fortyfive kilo", [45]],
    ["one hundred and twenty", [120]],
    ["ek sau bees kilo", [120]],
    ["dhai kilo", [2.5]],
    ["Single rep.", [1]],
    ["twelve and a half kilo 10 reps", [12.5, 10]],
    ["12 and a half kilo", [12.5]],
    ["12½ kg", [12.5]],
    ["sixty two and a half", [62.5]],
    ["sixty two point five kilo", [62.5]],
    ["62 point 5 kilo, 8 reps", [62.5, 8]],
    ["seven point two five kilo", [7.25]],
    ["saadhe barah kilo", [12.5]],
    ["साढ़े बारह किलो, दस reps", [12.5, 10]],
    ["साढ़े 12 किलो", [12.5]],
    ["baees kilo, अड़तालीस किलो", [22, 48]],
    ["అరవై ఐదు కిలో, ఎనిమిది reps", [65, 8]],
    ["నూట ఇరవై కిలో, పన్నెండున్నర", [120, 12.5]],
    ["அறுபத்தைந்து கிலோ, பத்து reps", [65, 10]],
    ["இருபத்தி ரெண்டு, முப்பத்திமூன்று, பன்னிரண்டரை", [22, 33, 12.5]],
    ["நூற்றி இருபது கிலோ", [120]],
    ["ಅರವತ್ತೈದು ಕಿಲೋ, ಹತ್ತು reps", [65, 10]],
    ["ಇಪ್ಪತ್ತೆರಡು, ಏಳೂವರೆ", [22, 7.5]],
  ])("reads %s", (sentence, numbers) => {
    const said = numbersSaid(sentence);
    for (const number of numbers) expect(said).toContain(number);
  });

  it("does not join separate numbers", () => {
    expect(numbersSaid("ten eight six")).toEqual([10, 8, 6]);
  });

  it("leaves out a whole number when a half or decimals belong to it", () => {
    expect(numbersSaid("twelve and a half kilo")).toEqual([12.5]);
    expect(numbersSaid("saadhe barah kilo")).toEqual([12.5]);
    expect(numbersSaid("12 point 5 kilo")).toEqual([12.5]);
    expect(numbersSaid("10 reps, half range")).toEqual([10]);
  });

  it("doesn't count the 'single' in an exercise's name", () => {
    expect(numbersSaid("Single-leg Romanian deadlift 20 kilo")).toEqual([20]);
  });
});

describe("exercise names", () => {
  it.each([
    ["Lat pull down 40 kilo", ["lat_pulldown"]],
    ["pull-down 40 kilo", ["lat_pulldown"]],
    ["Push ups 20, push-ups 15, push up 10", ["push_up", "push_up", "push_up"]],
    ["Pull ups 8", ["pull_up"]],
    ["Dead lift 100, phir T bar row 40", ["deadlift", "t_bar_row"]],
    ["Bench-press 60 kilo", ["flat_barbell_bench"]],
    ["Romanian dead lift 80 kilo", ["romanian_deadlift"]],
    ["Push up sets 3", ["push_up"]],
  ])("finds %s", (sentence, ids) => expect(exercisesNamed(sentence)).toEqual(ids));

  it.each(["Benchmark 60", "workbench 60", "dragonfly 20", "dipped 8", "squatting 5", "pull, down 40", "40 kilo 10 reps"])(
    "finds nothing in %s",
    (sentence) => expect(exercisesNamed(sentence)).toEqual([]),
  );

  it("fixes their spaces, and changes nothing else", () => {
    expect(withListedNames("Lat pull down 40 kilo, phir dead lift 100")).toBe("Lat pulldown 40 kilo, phir Deadlift 100");
    expect(withListedNames("T bar row 40, bench-press 60")).toBe("T-bar row 40, bench press 60");
    expect(withListedNames("Push-ups 20, sorry 25 reps")).toBe("Push-ups 20, sorry 25 reps");
    expect(withListedNames("BENCH 60 kilo, नहीं, 65 kilo")).toBe("BENCH 60 kilo, नहीं, 65 kilo");
  });
});

describe("checkActions", () => {
  it("keeps numbers that were said", () => {
    expect(checked(log({ reps: 8, weight: 60, unit: "kg" }), "Bench 60 kilo 8 reps")).toEqual({
      sets: 1,
      reps: 8,
      weight_kg: 60,
    });
  });

  it("accepts 'single' as the answer to how many reps", () => {
    const fix: RawAction = { type: "fix_last", which: "all", exercise_id: null, sets: null, reps: 1, weight: null, unit: null };
    expect(checked(fix, "Single rep.")).toMatchObject({ type: "fix_last", reps: 1 });
  });

  it("keeps the half in a weight, and doesn't believe a model that lost it", () => {
    const sentence = "twelve and a half kilo 10 reps";
    expect(checked(log({ reps: 10, weight: 12.5, unit: "kg" }), sentence)).toMatchObject({ reps: 10, weight_kg: 12.5 });
    expect(checked(log({ reps: 10, weight: 12, unit: "kg" }), sentence)).toMatchObject({ weight_kg: null });
  });

  it("drops a weight and reps the model made up", () => {
    expect(checked(log({ reps: 10, weight: 80, unit: "kg" }), "bench kiya")).toEqual({
      sets: 1,
      reps: null,
      weight_kg: null,
    });
  });

  it("converts pounds", () => {
    expect(checked(log({ weight: 135, unit: "lb" }), "bench 135 pounds")).toMatchObject({
      weight_kg: 61.23,
    });
  });

  it.each([
    ["a made-up set count", log({ sets: 4 }), "bench kiya", "how_many"],
    ["an impossible weight", log({ weight: 900, unit: "kg" }), "bench 900 kilo", "check_number"],
    ["an unknown exercise", log({}, { exercise_id: "unclear" }), "woh wala kiya", "which_exercise"],
    ["a goal with no exercise", { type: "set_goal", kind: "day_sets", exercise_id: null, target: 5 }, "goal 5 sets", "which_exercise"],
    ["9 gym days a week", { type: "set_goal", kind: "week_days", exercise_id: null, target: 9 }, "9 din gym", "check_number"],
    ["a fix that changes nothing", { type: "fix_last", which: "all", exercise_id: null, sets: null, reps: 10, weight: null, unit: null }, "nahi galat hai", "unclear"],
    ["small talk", { type: "ask_user", reason: "off_topic" }, "mausam kaisa hai", "off_topic"],
  ] as Array<[string, RawAction, string, string]>)("asks about %s", (_name, raw, sentence, question) => {
    expect(checked(raw, sentence)).toBe(question);
  });

  it("joins single sets when the count was said, and asks when it wasn't", () => {
    const one = { sets: 1, reps: null, weight: null, unit: null };
    const three = log({}, { groups: [one, one, one] });
    expect(checked(three, "plank ke 3 sets")).toEqual({ sets: 3, reps: null, weight_kg: null });
    expect(checked(three, "plank kiya")).toBe("how_many");
  });

  it("never saves seconds as reps", () => {
    const plank = log({ reps: 60 }, { exercise_id: "plank" });
    expect(checkActions([plank], "Plank 60 seconds").actions[0]).toMatchObject({ groups: [{ sets: 1, reps: null }] });
  });

  it("keeps a repeated rep count as separate sets", () => {
    const ten = { sets: 1, reps: 10, weight: null, unit: null };
    const { actions } = checkActions([log({}, { groups: [ten, ten] })], "bench 10, 10");
    expect(actions[0]).toMatchObject({ groups: [{ sets: 1, reps: 10 }, { sets: 1, reps: 10 }] });
  });

  it("asks when the model adds a set nobody mentioned", () => {
    const groups = [{ sets: 1, reps: 8, weight: 60, unit: "kg" }, { sets: 1, reps: 8, weight: null, unit: null }];
    expect(checked(log({}, { groups }), "bench 60 kilo 8 reps")).toBe("how_many");
  });

  it("asks when one exercise gets a set that belongs to another", () => {
    const set = (reps: number, weight: number) => ({ sets: 1, reps, weight, unit: "kg" });
    const raw = [log({}, { groups: [set(8, 60), set(8, 80)] }), log({}, { exercise_id: "back_squat", groups: [set(5, 80)] })];
    expect(checkActions(raw, "bench 60 kilo 8 reps, phir squats 80 kilo 5 reps").question).toBe("how_many");
  });

  it("allows several weights in pounds", () => {
    const groups = [135, 145].map((weight) => ({ sets: 1, reps: 5, weight, unit: "lb" }));
    expect(checkActions([log({}, { groups })], "bench 135, 145 pounds for 5").question).toBeNull();
  });

  it("allows one rep count for two exercises", () => {
    const raw = [log({ reps: 8 }), log({ reps: 8 }, { exercise_id: "back_squat" })];
    expect(checkActions(raw, "bench aur squats, dono 8 reps").question).toBeNull();
  });

  it("allows one rep count for several weights", () => {
    const groups = [60, 70, 80].map((weight) => ({ sets: 1, reps: 10, weight, unit: "kg" }));
    expect(checkActions([log({}, { groups })], "bench 60, 70, 80 kilo, 10 reps").question).toBeNull();
  });

  // The first sentence is from a real person. Inko saved both 10 and 5.
  it.each([
    ["Bench press 10 count, sorry, 5 counts பண்ணு.", { reps: 10 }, { reps: 5 }],
    ["Bench 60 kilo, 10, 8, sorry 7, 6", { reps: 8, weight: 60 }, { reps: 7, weight: 60 }],
    ["Bench 60 இல்ல 70 kilo", { weight: 60 }, { weight: 70 }],
    ["Bench 7.5 kilo, नहीं, 10 kilo", { weight: 7.5 }, { weight: 10 }],
  ])("asks when a replaced number was kept: %s", (sentence, old, replacement) => {
    const groups = [old, replacement].map((g) => ({ sets: 1, reps: null, weight: null, unit: null, ...g }));
    expect(checkActions([log({}, { groups })], sentence).question).toBe("check_number");
  });

  it.each([
    ["Bench press 10 count, sorry, 5 counts", [{ reps: 5 }]],
    ["Sorry, bench 60 kilo, 10, 8", [{ reps: 10, weight: 60 }, { reps: 8, weight: 60 }]],
    ["Bench 60 kilo, 10, 8, sorry 7, 6", [{ reps: 10, weight: 60 }, { reps: 7, weight: 60 }, { reps: 6, weight: 60 }]],
  ])("accepts a correction that was understood: %s", (sentence, sets) => {
    const groups = sets.map((g: object) => ({ sets: 1, reps: null, weight: null, unit: null, ...g }));
    expect(checkActions([log({}, { groups })], sentence).question).toBeNull();
  });

  it("ignores the current exercise in a fix", () => {
    const raw: RawAction = { type: "fix_last", which: "all", exercise_id: "deadlift", sets: null, reps: 10, weight: null, unit: null };
    expect(checkActions([raw], "nahi 10 reps", "deadlift").actions[0]).toMatchObject({ exercise_id: null, reps: 10 });
  });

  it("returns nothing if any part of the sentence needs an answer", () => {
    const result = checkActions([log({ reps: 8 }), log({}, { exercise_id: "unclear" })], "bench 8 reps, phir woh");
    expect(result).toEqual({ actions: [], question: "which_exercise" });
  });
});

describe("a new set must not replace the last one", () => {
  const change = { type: "fix_last", which: "all", exercise_id: null, sets: null, reps: null, weight: 70, unit: "kg" } as const;

  it.each(["Bench 70 kilo", "Bench press 70 kg", "BENCH 70", "Lat pull down 70 kilo", "Push-ups 20", "Dead lift 70"])("spots a new set: %s", (sentence) =>
    expect(looksLikeNewSet([change], sentence)).toBe(true),
  );

  it.each(["No, bench was 70 kilo", "Bench galat hai, 70 kilo tha", "Change the bench to 70 kilo", "Bench नहीं, 70 किलो", "70 kilo tha"])(
    "leaves a real correction alone: %s",
    (sentence) => expect(looksLikeNewSet([change], sentence)).toBe(false),
  );

  it.each(["10 more reps at 70 kilo", "Another set, 70 kilo", "ek aur set 70 kilo", "एक और set, 70 kilo", "మరో సెట్ 70 kilo"])(
    "spots another set when no exercise is named: %s",
    (sentence) => {
      expect(looksLikeNewSet([change], sentence)).toBe(true);
      expect(looksLikeNewSet([change], sentence, "flat_barbell_bench")).toBe(true);
    },
  );

  it.each(["65 kilo tha", "10 reps aur 70 kilo", "Nahi, ek aur rep tha", "anymore 70"])("does not hear another set in: %s", (sentence) =>
    expect(looksLikeNewSet([change], sentence)).toBe(false),
  );

  it.each([
    ["Squat 80 kilo 5 reps, sorry 6 reps", "flat_barbell_bench", true],
    ["Deadlift 100 kilo, nahi nahi, 120 kilo 5 reps", "flat_barbell_bench", true],
    ["Squats, sorry, leg press 150 kilo", "flat_barbell_bench", true],
    ["No, it was incline bench", "flat_barbell_bench", false],
    ["Sorry, squat tha", "flat_barbell_bench", false],
    ["Bench galat hai, incline bench tha", "flat_barbell_bench", false],
    ["It was squat, not bench", "flat_barbell_bench", false],
    // People shorten the name of the exercise they just did.
    ["Bench galat hai, 65 kilo tha", "incline_barbell_bench", false],
    ["Squat 80 kilo, sorry, 85", "front_squat", false],
    ["Squat 80 kilo, sorry, 85", null, false],
  ] as const)("tells a new set that corrects itself from a correction: %s (last: %s)", (sentence, last, isNew) =>
    expect(looksLikeNewSet([change], sentence, null, last)).toBe(isNew),
  );

  it("tells an answer from a set of another exercise while Inko waits", () => {
    const waiting = "flat_barbell_bench";
    expect(looksLikeNewSet([change], "Bench press 8 reps", waiting)).toBe(false);
    expect(looksLikeNewSet([change], "8", waiting)).toBe(false);
    expect(looksLikeNewSet([change], "Plank 60 seconds", waiting)).toBe(true);
    expect(looksLikeNewSet([change], "Incline bench 8 reps", waiting)).toBe(true);
    expect(looksLikeNewSet([change], "Lat pull down 40 kilo 10 reps.", waiting)).toBe(true);
    expect(looksLikeNewSet([change], "Lat pull down 10 reps", "lat_pulldown")).toBe(false);
  });
});

it("reads a whole set said during the rest as a new set, not a change", () => {
  const fix = { type: "fix_last", which: "all", exercise_id: null, sets: null, reps: 15, weight: 13, unit: "kg" } as const;
  expect(looksLikeNewSet([fix], "13 kilos, 15 reps")).toBe(true);
  expect(looksLikeNewSet([fix], "nahi, 13 kilo 15 reps")).toBe(false);
  expect(looksLikeNewSet([{ ...fix, reps: null }], "13 kilo tha")).toBe(false);
  // While Inko waits for the reps, it's the answer.
  expect(looksLikeNewSet([fix], "13 kilos, 15 reps", "lateral_raise")).toBe(false);
});
