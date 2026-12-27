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
  raw = withoutEmptyRepeats(raw);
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
