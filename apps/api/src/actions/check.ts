import { EXERCISES, type Action, type Question, type SetGroup } from "@inko/shared";
import { couldMean, exercisesNamed } from "./names";
import { numbersSaid } from "./numbers";
import type { RawAction } from "./tools";

/**
 * The rule behind this file: the model suggests, our code decides.
 *
 * A wrong weight that is saved silently is Inko's worst mistake, because the
 * person may never notice. So a number passes only if it was in the sentence.
 */

type RawGroup = Extract<RawAction, { type: "log_sets" }>["groups"][number];

const KG_PER_LB = 0.45359237;
const LIMITS = { sets: 20, reps: 200, weightKg: 600, goalSets: 50, goalDays: 7 };

/** Thrown inside this file to stop early. `checkActions` turns it into a result. */
class NeedsAnswer extends Error {
  constructor(readonly question: Question) {
    super(question);
  }
}

export type CheckResult =
  | { actions: Action[]; question: null }
  | { actions: []; question: Question };

/**
 * Checks everything the model chose for one sentence.
 *
 * It is all or nothing: if one action needs an answer, none are returned. One
 * sentence is one command, so half of it should never be saved.
 *
 * @param raw what the model chose
 * @param sentence what the person said, used to check the numbers
 * @param lastExerciseId the exercise of the last entry, if there is one
 */
export function checkActions(
  raw: RawAction[],
  sentence: string,
  lastExerciseId: string | null = null,
): CheckResult {
  const said = numbersSaid(sentence);
  const allGroups = raw.flatMap((action) => (action.type === "log_sets" ? action.groups : []));
  try {
    refuseReplacedNumbers(raw, sentence);
    return { actions: raw.map((action) => checkOne(action, said, allGroups, lastExerciseId)), question: null };
  } catch (error) {
    if (error instanceof NeedsAnswer) return { actions: [], question: error.question };
    throw error;
  }
}

function checkOne(
  raw: RawAction,
  said: number[],
  allGroups: RawGroup[],
  lastExerciseId: string | null,
): Action {
  switch (raw.type) {
    case "ask_user":
      throw new NeedsAnswer(raw.reason);
    case "undo_last":
    case "get_summary":
      return raw;
    case "log_sets":
      return {
        type: raw.type,
        exercise_id: knownExercise(raw.exercise_id),
        mode: raw.mode,
        groups: withoutMadeUpSets(raw.groups, said, allGroups).map(
          (group): SetGroup => ({
            // "Bench 60 kilo, 8 reps" means one set, although nobody says "one".
            sets: group.sets === 1 ? 1 : required(group.sets, said, LIMITS.sets),
            // "Plank 60 seconds" is a time. The model has only reps to put it in.
            reps: TIMED.has(raw.exercise_id ?? "") ? null : optional(group.reps, said, LIMITS.reps),
            weight_kg: weightInKg(group.weight, group.unit, said),
          }),
        ),
      };
    case "fix_last": {
      const fix = {
        // The model often repeats the current exercise. That isn't a change.
        exercise_id:
          raw.exercise_id === null || raw.exercise_id === lastExerciseId
            ? null
            : knownExercise(raw.exercise_id),
        sets: optional(raw.sets, said, LIMITS.sets),
        reps: optional(raw.reps, said, LIMITS.reps),
        weight_kg: weightInKg(raw.weight, raw.unit, said),
      };
      // Nothing left to change means we didn't really understand the fix.
      if (Object.values(fix).every((value) => value === null)) throw new NeedsAnswer("unclear");
      return { type: raw.type, which: raw.which, ...fix };
    }
    case "set_goal":
      if (raw.kind === "week_days") {
        const target = required(raw.target, said, LIMITS.goalDays);
        return { type: raw.type, kind: raw.kind, exercise_id: null, target };
      }
      return {
        type: raw.type,
        kind: raw.kind,
        exercise_id: knownExercise(raw.exercise_id),
        target: required(raw.target, said, LIMITS.goalSets),
      };
  }
}

/**
 * Makes sure the model didn't add sets of its own.
 *
 * First it joins equal single sets, because "3 sets" sometimes comes back as
 * three groups of one set. After that, each group must have a number of its own
 * from the sentence. In "60 kilo, 10, 8" the 10 and the 8 each stand for a set.
 * A third group that reuses the 8 stands for nothing, so Inko asks.
 *
 * Numbers are counted over the whole sentence, because the model sometimes
 * gives one exercise a set that belongs to another. A single group is always
 * fine: "bench aur squats, dono 8 reps" says 8 once but means both.
 */
function withoutMadeUpSets(groups: RawGroup[], said: number[], allGroups: RawGroup[]): RawGroup[] {
  const first = groups[0];
  if (!first || groups.length === 1) return groups;

  const allSame = groups.every(
    (g) => g.sets === 1 && g.reps === first.reps && g.weight === first.weight,
  );
  if (allSame && said.includes(groups.length)) return [{ ...first, sets: groups.length }];

  const hasOwn = (group: RawGroup, key: "reps" | "weight") => {
    const value = group[key];
    if (value === null) return false;
    const timesUsed = allGroups.filter((g) => g[key] === value).length;
    return timesUsed <= said.filter((n) => n === value).length;
  };
  if (!groups.every((g) => hasOwn(g, "reps") || hasOwn(g, "weight"))) {
    throw new NeedsAnswer("how_many");
  }
  return groups;
}

// Words people use when they correct themselves. \b works only for English
// letters, so the pattern checks for letters of any script on both sides.
const CORRECTION =
  /(?<![\p{L}\p{M}])(?:sorry|i mean|no no|actually|wait|matlab|nahi|nahin|illa|illai|सॉरी|नहीं|मतलब|சாரி|மன்னிக்கவும்|இல்ல|இல்லை)(?![\p{L}\p{M}])/giu;

/**
 * Asks again if the model kept a number the speaker replaced.
 *
 * In "10 count, sorry, 5 counts" the 5 replaces the 10. Both were said, so the
 * other checks accept both. This one looks at the phrases on each side of
 * "sorry": if one exercise got a number from both sides for the same thing, such
 * as reps, the old number was probably kept.
 *
 * It only asks and never picks the number itself, because a wrong guess would be
 * saved silently.
 */
function refuseReplacedNumbers(raw: RawAction[], sentence: string): void {
  // Every value that would be saved, such as "flat_barbell_bench reps" -> 10, 5.
  const saved = new Map<string, Set<number>>();
  for (const action of raw) {
    if (action.type !== "log_sets") continue;
    for (const group of action.groups) {
      for (const key of ["sets", "reps", "weight"] as const) {
        const value = group[key];
        if (value === null) continue;
        const name = `${action.exercise_id} ${key}`;
        saved.set(name, (saved.get(name) ?? new Set()).add(value));
      }
    }
  }

  const text = sentence.normalize("NFC");
  for (const match of text.matchAll(CORRECTION)) {
    const before = numbersSaid(phrases(text.slice(0, match.index)).at(-1) ?? "");
    const after = numbersSaid(phrases(text.slice(match.index + match[0].length))[0] ?? "");
    for (const values of saved.values()) {
      const keptOld = before.some((n) => values.has(n) && !after.includes(n));
      const keptNew = after.some((n) => values.has(n) && !before.includes(n));
      if (keptOld && keptNew) throw new NeedsAnswer("check_number");
    }
  }
}

// Words that show the person really is changing something they said before.
const CHANGE =
  /(?<![\p{L}\p{M}])(?:no|not|wrong|change|fix|correct|instead|should|galat|badlo|badal|nahin?|गलत|ग़लत|बदलो|बदल|தப்பு|மாத்து|மாற்று)(?![\p{L}\p{M}])/iu;

// Words that mean another set, such as "10 more reps" or "ek aur set". The Telugu
// "ఇంకో" is left out, because it could be Inko's own name.
const ANOTHER =
  /(?<![\p{L}\p{M}])(?:more|another|ek aur|aur ek|एक और|और एक|मोर|ఇంకొక|ఇంకో సెట్|మరో|మరొక|innoru|இன்னொரு)(?![\p{L}\p{M}])/iu;

/** Exercises counted in seconds, not reps. */
const TIMED = new Set<string>(EXERCISES.filter((e) => "kind" in e && e.kind === "duration").map((e) => e.id));

/**
 * Spots a new set that is about to replace a saved one.
 *
 * After a bench set, the model once read "Bench 70 kilo" as a change to that
 * set. Someone correcting themselves says so ("nahi", "galat"), or leaves the
 * exercise out ("65 kilo tha"). Naming the exercise with no such word is how a
 * new set sounds. A saved weight that was replaced silently may never be noticed.
 *
 * "10 more reps at 60 kilo" names no exercise, but "more" means another set too.
 * It is never a value to change to: 10 more is not the same as 10.
 *
 * A new set can also correct itself: "Squat 80 kilo 5 reps, sorry 6 reps" once
 * replaced a bench set. There, another exercise comes before the correction word.
 * In "No, it was incline bench" the correction word comes first.
 *
 * @param waitingFor the exercise whose reps Inko just asked for, or null. Naming
 *   that one is an answer ("bench 8 reps"). Naming another is still a new set:
 *   "Plank 60 seconds" was once saved as 60 reps of bench.
 * @param lastExerciseId the exercise of the last entry, if there is one
 */
export function looksLikeNewSet(
  raw: RawAction[],
  sentence: string,
  waitingFor: string | null = null,
  lastExerciseId: string | null = null,
): boolean {
  if (!raw.some((action) => action.type === "fix_last")) return false;
  const text = sentence.normalize("NFC");
  const named = exercisesNamed(text);
  const corrections = [text.search(CHANGE), text.search(CORRECTION)].filter((at) => at >= 0);
  if (corrections.length === 0) return ANOTHER.test(text) || named.some((id) => id !== waitingFor) || wholeSet(raw, waitingFor);

  if (lastExerciseId === null || named.some((id) => couldMean(id, lastExerciseId))) return false;
  return exercisesNamed(text.slice(0, Math.min(...corrections))).length > 0;
}

/**
 * True if a change gives both the weight and the reps, as in "13 kilo, 15 reps".
 * That's how a new set sounds. Someone fixing the last set says so ("nahi") or
 * gives the one number that was wrong ("65 kilo tha"). While Inko waits for the
 * reps, a whole set is still the answer.
 */
function wholeSet(raw: RawAction[], waitingFor: string | null): boolean {
  return waitingFor === null && raw.some((action) => action.type === "fix_last" && action.reps !== null && action.weight !== null);
}

/** Splits at commas and full stops, but not inside a number such as 7.5. */
function phrases(text: string): string[] {
  return text.split(/[,.;]\s/).filter((part) => /[\p{L}\p{N}]/u.test(part));
}

function knownExercise(id: string | null): string {
  if (id === null || id === "unclear") throw new NeedsAnswer("which_exercise");
  return id;
}

/** A number we can't do without, such as a goal. Asks if it wasn't said. */
function required(value: number, said: number[], max: number): number {
  if (!said.includes(value)) throw new NeedsAnswer("how_many");
  if (value < 1 || value > max) throw new NeedsAnswer("check_number");
  return value;
}

/** A number that may be missing. If it wasn't said, it is dropped, not guessed. */
function optional(value: number | null, said: number[], max: number): number | null {
  if (value === null || !said.includes(value)) return null;
  if (value < 1 || value > max) throw new NeedsAnswer("check_number");
  return value;
}

function weightInKg(
  weight: number | null,
  unit: "kg" | "lb" | null,
  said: number[],
): number | null {
  if (weight === null || !said.includes(weight)) return null;
  // Two decimals, because that is what the database column will hold.
  const kg = unit === "lb" ? Math.round(weight * KG_PER_LB * 100) / 100 : weight;
  if (kg < 0 || kg > LIMITS.weightKg) throw new NeedsAnswer("check_number");
  return kg;
}
