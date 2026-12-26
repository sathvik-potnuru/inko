import type { CommandContext } from "@inko/shared";
import { checkActions, looksLikeNewSet, type CheckResult } from "./actions/check";
import { exercisesNamed, withListedNames } from "./actions/names";
import type { RawAction } from "./actions/tools";
import { chooseActions, type ChooseOptions } from "./sarvam/llm";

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
 * @param sentence what the person said or typed
 * @param context what the app already knows
 * @returns actions that are safe to save, or one question
 * @throws {SarvamError} if Sarvam can't be reached or gives no usable answer
 */
export async function understand(
  sentence: string,
  context: CommandContext,
  options: Omit<ChooseOptions, "context">,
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
  return checkActions(raw, sentence, last);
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
