import type { CommandContext } from "@inko/shared";
import { checkActions, looksLikeNewSet, type CheckResult } from "./actions/check";
import { chooseActions, type ChooseOptions } from "./sarvam/llm";

/**
 * Turns one sentence into checked actions: 105B suggests, then our code decides.
 *
 * If a new set was read as a change to the last one, it asks 105B again without
 * telling it about the last set. With nothing to change, "Bench 70 kilo" can
 * only be a new set. We do this instead of adding another instruction, because
 * an extra instruction made other sentences worse in our tests.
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
  let raw = await chooseActions(sentence, { ...options, context });
  // While Inko waits for the reps, "bench 8 reps" really is about the last set.
  const waitingFor = context.inko_just_asked ? (context.last_command?.exercise_id ?? null) : null;
  if (looksLikeNewSet(raw, sentence, waitingFor)) {
    raw = await chooseActions(sentence, { ...options, context: { ...context, last_command: null, inko_just_asked: null } });
    if (looksLikeNewSet(raw, sentence)) return { actions: [], question: "unclear" };
  }
  return checkActions(raw, sentence, context.last_command?.exercise_id);
}
