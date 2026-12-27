import type { CommandContext } from "@inko/shared";
import { checkActions, looksLikeNewSet, type CheckResult } from "./actions/check";
import { exercisesNamed, withListedNames } from "./actions/names";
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
  let raw = await chooseActions(forModel, { ...options, context });
  const last = context.last_command?.exercise_id ?? null;
  // While Inko waits for the reps, "bench 8 reps" really is about the last set.
  const waitingFor = context.inko_just_asked ? last : null;
  if (looksLikeNewSet(raw, sentence, waitingFor, last)) {
    const sameExercise = meansLastExercise(raw, sentence, last) ? last : null;
    raw = await chooseActions(forModel, { ...options, context: { ...context, last_command: null, inko_just_asked: null } });
    if (looksLikeNewSet(raw, sentence, null, last)) return { actions: [], question: "unclear" };
    if (sameExercise) {
      raw = raw.map((action) =>
        action.type === "log_sets" && action.exercise_id === "unclear" ? { ...action, exercise_id: sameExercise } : action,
      );
    }
  }
  raw = withoutEmptyRepeats(raw.map(joinSplitSets));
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
