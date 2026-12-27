import type { CommandContext } from "@inko/shared";
import { checkActions, looksLikeNewSet, saysAnother, type CheckResult } from "./actions/check";
import { couldMean, exercisesNamed, withListedNames } from "./actions/names";
import { numbersSaid } from "./actions/numbers";
import type { RawAction } from "./actions/tools";
import { chooseActions, type ChooseOptions } from "./sarvam/llm";
import { soundsRight } from "./sarvam/prism";

export interface UnderstandOptions extends Omit<ChooseOptions, "context"> {
  /** Asks Prism for a second opinion. People can turn this off in the app. */
  doubleCheck?: boolean;
  /** Called with Prism's score, from 0 to 1. */
  onScore?: (score: number) => void;
}

/**
 * Turns one sentence into checked actions: 105B suggests, then our code decides.
 *
 * If a new set was read as a change to the last one, it asks 105B again without
 * telling it about the last set. With nothing to change, "Bench 70 kilo" can
 * only be a new set. We do this instead of adding another instruction, because
 * an extra instruction made other sentences worse in our tests.
 *
 * "10 more reps" then has no exercise, so our code puts the last one back.
 *
 * 105B is told which exercise is open on the screen, and uses it for a set that
 * names none.
 *
 * With `doubleCheck`, Prism then looks at the result. If it doubts it, Inko asks.
 *
 * @param sentence what the person said or typed
 * @param context what the app already knows
 * @returns actions that are safe to save, or one question
 * @throws {SarvamError} if Sarvam can't be reached or gives no usable answer
 */
export async function understand(
  sentence: string,
  context: CommandContext,
  { doubleCheck = false, onScore, ...options }: UnderstandOptions,
): Promise<CheckResult> {
  const forModel = withListedNames(sentence);
  const tidy = (actions: RawAction[]) =>
    withNamedExercise(withSaidRoles(withoutEmptyRepeats(actions.map(joinSplitSets)), sentence), sentence);
  let raw = tidy(await chooseActions(forModel, { ...options, context }));
  const last = context.last_command?.exercise_id ?? null;
  // While Inko waits for the reps, "bench 8 reps" really is about the last set.
  const waitingFor = context.inko_just_asked ? last : null;
  const again = last !== null && waitingFor === null ? asCorrection(raw, sentence, last) : null;
  if (again) raw = again;
  else if (looksLikeNewSet(raw, sentence, waitingFor, last)) {
    const sameExercise = meansLastExercise(raw, sentence, last) ? last : null;
    raw = tidy(await chooseActions(forModel, { ...options, context: { ...context, last_command: null, inko_just_asked: null } }));
    if (looksLikeNewSet(raw, sentence, null, last)) return { actions: [], question: "unclear" };
    if (sameExercise) {
      raw = raw.map((action) =>
        action.type === "log_sets" && action.exercise_id === "unclear" ? { ...action, exercise_id: sameExercise } : action,
      );
    }
  }
  const result = checkActions(raw, sentence, last);
  if (!doubleCheck || result.question !== null) return result;
  const { apiKey, fetchFn } = options;
  const meant = await soundsRight(sentence, result.actions, context, { apiKey, fetchFn }, onScore);
  return meant ? result : { actions: [], question: "unclear" };
}

/**
 * True if the sentence names no exercise and 105B took it to be about the last
 * one. If 105B heard another exercise, or a vague one ("that machine"), Inko must
 * ask instead of assuming.
 */
function meansLastExercise(raw: RawAction[], sentence: string, last: string | null): boolean {
  return (
    exercisesNamed(sentence).length === 0 &&
    raw.every((action) => !("exercise_id" in action) || action.exercise_id === null || action.exercise_id === last)
  );
}

/**
 * Drops a log_sets call with no numbers at all when another call in the same
 * sentence logs numbers for that exercise. 105B sometimes adds one after "10 reps,
 * 20 kilo", and the app would then add an empty set and ask for its reps.
 */
function withoutEmptyRepeats(raw: RawAction[]): RawAction[] {
  const empty = (action: RawAction) =>
    action.type === "log_sets" && action.groups.every((g) => g.sets === 1 && g.reps === null && g.weight === null);
  return raw.filter(
    (action) =>
      !empty(action) ||
      !raw.some((other) => other !== action && !empty(other) && other.type === "log_sets" && action.type === "log_sets" && other.exercise_id === action.exercise_id),
  );
}

type LogSets = Extract<RawAction, { type: "log_sets" }>;

/**
 * Tidies the sets 105B read from one sentence.
 *
 * It joins a set split in two at a comma. "13 kilos, 15 reps" once came back as
 * 13 kg with no reps, then 15 reps with no weight. A weight on its own followed
 * by reps on their own is always one set, so they become one group.
 *
 * It also carries a weight forward. "60 kilo, 10, 8, 6" came back with 60 kg on
 * the first set only, and the other two would have been saved with no weight.
 */
function joinSplitSets(action: RawAction): RawAction {
  if (action.type !== "log_sets") return action;
  const groups: LogSets["groups"] = [];
  for (const group of action.groups) {
    const before = groups.at(-1);
    const weightThenReps = before?.reps === null && before.weight !== null && group.weight === null && group.reps !== null;
    const repsThenWeight = before?.weight === null && before.reps !== null && group.reps === null && group.weight !== null;
    if (before && before.sets === 1 && group.sets === 1 && (weightThenReps || repsThenWeight)) {
      groups[groups.length - 1] = { sets: 1, reps: before.reps ?? group.reps, weight: before.weight ?? group.weight, unit: before.unit ?? group.unit };
    } else if (before && before.weight !== null && group.weight === null && group.reps !== null) {
      // "60 kilo, 10, 8, 6": the weight is said once and holds for the sets after it.
      groups.push({ ...group, weight: before.weight, unit: before.unit });
    } else groups.push(group);
  }
  return { ...action, groups };
}

// A number with its unit right after it: "15 kilos", "35 reps", "barah kilo". The
// number is one word, digits or a number word, which numbersSaid reads.
const WEIGHT_SAID = /([\p{L}\p{M}\d.]+)\s*(kgs?|kilos?|kilograms?|किलो|lbs?|pounds?)(?![\p{L}\p{M}])/giu;
const REPS_SAID = /([\p{L}\p{M}\d]+)\s*(reps?|repetitions?|रेप्स|रेप|baar|times)(?![\p{L}\p{M}])/giu;

/** The number in one word, or null if it isn't one. */
function numberIn(word: string): number | null {
  const found = numbersSaid(word);
  return found.length === 1 ? found[0]! : null;
}

/**
 * Puts each number where the speaker said it goes, for one plain set or a
 * correction of one.
 *
 * With high reps, 105B swapped "15 kilos, 35 reps" into 35 kg × 15, or made two
 * sets of it. Prism caught it, so Inko asked again and again. When the sentence
 * has just one weight and one reps count, each with its unit next to it, and no
 * other number, our code knows the set without guessing. "Twenty five kilo" has
 * two words, so its "five" doesn't match the 25 that was said, and 105B decides.
 */
function withSaidRoles(raw: RawAction[], sentence: string): RawAction[] {
  const [only] = raw;
  if (raw.length !== 1 || (only?.type !== "log_sets" && only?.type !== "fix_last")) return raw;
  const weights = [...sentence.matchAll(WEIGHT_SAID)];
  const reps = [...sentence.matchAll(REPS_SAID)];
  if (weights.length !== 1 || reps.length !== 1) return raw;
  const weight = numberIn(weights[0]![1]!);
  const count = numberIn(reps[0]![1]!);
  const said = numbersSaid(sentence).sort((a, b) => a - b);
  if (weight === null || count === null || said.length !== 2 || said.join() !== [weight, count].sort((a, b) => a - b).join()) return raw;
  const unit = /^(lbs?|pounds?)$/i.test(weights[0]![2]!) ? "lb" : "kg";
  if (only.type === "fix_last") return [{ ...only, reps: count, weight, unit }];
  return [{ ...only, groups: [{ sets: 1, reps: count, weight, unit }] }];
}

/**
 * Uses the exercise the sentence names, when it names exactly one.
 *
 * 105B once logged "Dumbbell curls, 12 kilos, 12 reps" as barbell curl. Prism
 * caught it, so Inko kept asking. Our matcher reads the longest name it finds,
 * so "dumbbell curl" wins over "curl". A short name that could mean 105B's pick
 * is left alone: after incline bench, people just say "bench".
 */
function withNamedExercise(raw: RawAction[], sentence: string): RawAction[] {
  const named = [...new Set(exercisesNamed(sentence))];
  const logs = raw.filter((action) => action.type === "log_sets");
  if (named.length !== 1 || logs.length !== 1 || raw.length !== 1) return raw;
  const id = named[0]!;
  const log = logs[0]!;
  if (log.exercise_id === id || (log.exercise_id !== "unclear" && couldMean(id, log.exercise_id))) return raw;
  return [{ ...log, exercise_id: id }];
}

/**
 * Reads one set said during the rest as a correction of the last one.
 *
 * The app sends the last entry only while the rest timer runs with that exercise
 * open (or while Inko waits for the reps, which isn't handled here). Then saying
 * the weight and reps again fixes that set: "15 kilo, 35 reps". Once the rest is
 * over the app leaves it out, so the same words are a new set.
 *
 * Naming an exercise, even the same one ("Squat 70 kilo"), or asking for another
 * set ("ek aur"), is still new: that's how people start the next set. A change
 * 105B already made (fix_last) is left to looksLikeNewSet.
 *
 * @returns the correction, or null if the sentence isn't one
 */
function asCorrection(raw: RawAction[], sentence: string, last: string): RawAction[] | null {
  if (saysAnother(sentence) || exercisesNamed(sentence).length > 0) return null;
  const [only] = raw;
  if (!only || raw.length !== 1 || only.type !== "log_sets" || only.groups.length !== 1) return null;
  const group = only.groups[0]!;
  if (group.sets !== 1 || (group.reps === null && group.weight === null)) return null;
  if (only.exercise_id !== last && only.exercise_id !== "unclear") return null;
  return [{ type: "fix_last", which: "last_set", exercise_id: null, sets: null, reps: group.reps, weight: group.weight, unit: group.unit }];
}
