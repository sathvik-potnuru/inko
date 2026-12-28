import type { CommandContext } from "@inko/shared";
import { asksForAnother, checkActions, looksLikeNewSet, type CheckResult } from "./actions/check";
import { couldMean, exercisesNamed, withListedNames } from "./actions/names";
import { numbersSaid } from "./actions/numbers";
import { tidy } from "./actions/tidy";
import type { RawAction } from "./actions/tools";
import { withoutSetNumber } from "./actions/units";
import { chooseActions, type ChooseOptions } from "./sarvam/llm";
import { soundsRight } from "./sarvam/prism";
import { asksToRemove, askWrongExercise, mayBeWrongExercise, type WrongExercise } from "./sarvam/wrongExercise";

/** What to save, or one question. `hint` says when the question is about the last exercise. */
export type Understood = CheckResult & { hint?: "exercise" };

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
 * "10 more reps" then has no exercise, so our code uses the one open on the screen,
 * or the last one.
 *
 * A sentence that may say the last exercise was wrong goes to `askWrongExercise` first.
 *
 * With `doubleCheck`, Prism then looks at the result. If it doubts it, Inko asks.
 *
 * @param spoken what the person said or typed
 * @param known what the app already knows
 * @returns actions that are safe to save, or one question
 * @throws {SarvamError} if Sarvam can't be reached or gives no usable answer
 */
export async function understand(
  spoken: string,
  known: CommandContext,
  { doubleCheck = false, onScore, ...options }: UnderstandOptions,
): Promise<Understood> {
  const last = known.last_command?.exercise_id ?? null;
  // The app opens the next exercise once one is finished. "One more set" still means
  // the finished one, unless they have already started the open one.
  const started = known.today.some((e) => e.exercise_id === known.open_exercise);
  const context = last !== null && !started && asksForAnother(spoken) ? { ...known, open_exercise: last } : known;
  const open = context.open_exercise ?? last;
  const about = exercisesNamed(spoken)[0] ?? open;
  const sentence = withoutSetNumber(spoken, context.today.find((e) => e.exercise_id === about)?.sets ?? 0);
  const forModel = withListedNames(sentence);
  const asksExercise = context.inko_just_asked === "exercise";
  // 105B's main prompt knows only missing numbers.
  const forPrompt = asksExercise ? { ...context, inko_just_asked: null } : context;
  let actions: Promise<RawAction[]> | null = null;
  if (last !== null && mayBeWrongExercise(sentence, asksExercise)) {
    // With numbers it's often "no, 10 reps", and "no, remove it" needs the usual answer too.
    // Asking both at once keeps that as quick as before.
    if (numbersSaid(sentence).length > 0 || asksToRemove(sentence)) {
      actions = chooseActions(forModel, { ...options, context: forPrompt });
      actions.catch(() => {}); // Read below, or not needed.
    }
    const wrong = await askWrongExercise(forModel, last, context, options);
    const moved = wrong && (await moveExercise(wrong, sentence, last, context, { doubleCheck, onScore, ...options }));
    if (moved) return moved;
  }
  let raw = tidy(await (actions ?? chooseActions(forModel, { ...options, context: forPrompt })), sentence);
  // While Inko waits for the reps, "bench 8 reps" really is about the last set.
  const waitingFor = forPrompt.inko_just_asked ? last : null;
  raw = raw.length === 1 ? raw.map((action) => asAnswer(action, sentence, waitingFor)) : raw;
  if (looksLikeNewSet(raw, sentence, waitingFor, last)) {
    const sameExercise = meansExercise(raw, sentence, [last, open]) && open !== "custom" ? open : null;
    raw = tidy(await chooseActions(forModel, { ...options, context: { ...context, last_command: null, inko_just_asked: null } }), sentence);
    if (looksLikeNewSet(raw, sentence, null, last)) return { actions: [], question: "unclear" };
    if (sameExercise) {
      raw = raw.map((action) =>
        action.type === "log_sets" && action.exercise_id === "unclear" ? { ...action, exercise_id: sameExercise } : action,
      );
    }
  }
  // Two cases where 105B picks an exercise nobody meant. We can't log the person's own
  // exercises yet, so with one open it takes the last one. And "that machine" is not
  // the one on the screen.
  if ((context.open_exercise === "custom" || ELSEWHERE.test(sentence)) && raw.some((a) => a.type === "log_sets") && meansExercise(raw, sentence, [last, open])) {
    return { actions: [], question: "which_exercise" };
  }
  const result = checkActions(raw, sentence, last, { asked: forPrompt.inko_just_asked, unit: context.unit });
  if (!doubleCheck || result.question !== null) return result;
  const { apiKey, fetchFn } = options;
  const meant = await soundsRight(sentence, result.actions, context, { apiKey, fetchFn }, onScore);
  return meant ? result : { actions: [], question: "unclear" };
}

/** Asks for the right exercise. The app then moves the set, so its numbers needn't be said again. */
const WHICH_EXERCISE: Understood = { actions: [], question: "which_exercise", hint: "exercise" };

/**
 * Turns "the exercise was wrong" into a change to the last entry, or a question.
 *
 * @param wrong what 105B understood
 * @returns null if it names the exercise that is saved already, as in "no, bench was 70
 *   kilo". That is about the number, so it is read as usual
 */
async function moveExercise(
  { exercise_id: right, ...numbers }: WrongExercise,
  sentence: string,
  last: string,
  context: CommandContext,
  { doubleCheck, onScore, apiKey, fetchFn }: UnderstandOptions,
): Promise<Understood | null> {
  if (right === last && numbersSaid(sentence).length > 0) return null;
  // If they said a name we know, 105B's pick must be able to mean it.
  const named = exercisesNamed(sentence);
  if (right === null || right === last || (named.length > 0 && !named.some((id) => couldMean(id, right)))) return WHICH_EXERCISE;
  const result = checkActions([{ type: "fix_last", which: "all", exercise_id: right, sets: null, ...numbers }], sentence, last, { unit: context.unit });
  if (!doubleCheck || result.question !== null) return result;
  return (await soundsRight(sentence, result.actions, context, { apiKey, fetchFn }, onScore)) ? result : WHICH_EXERCISE;
}

/**
 * While Inko waits for a number, one set of that exercise is the answer. 105B sometimes
 * reads "Lat pulldown 10 reps" as a new set, which would leave the first one unfinished.
 *
 * @param waitingFor the exercise that lacks a number, or null
 */
function asAnswer(action: RawAction, sentence: string, waitingFor: string | null): RawAction {
  if (waitingFor === null || action.type !== "log_sets" || action.exercise_id !== waitingFor || asksForAnother(sentence)) return action;
  const [group] = action.groups;
  if (action.groups.length !== 1 || action.mode !== "add" || group!.sets !== 1) return action;
  const { reps, weight, unit } = group!;
  return { type: "fix_last", which: "all", exercise_id: null, sets: null, reps, weight, unit };
}

/** Points at another machine without naming it. */
const ELSEWHERE = /(?<![\p{L}\p{M}])(?:that|other|woh?|vo|us|वो|वह|उस|ఆ|అది|அந்த|ಆ)\s+(?:machine|exercise|मशीन|మెషిన్|మిషన్|மெஷின்|ಮೆಷಿನ್)/iu;

/**
 * True if the sentence names no exercise and 105B took it to be about one of
 * these: the last one or the one on the screen. If 105B heard another exercise, or a vague one ("that machine"), Inko must
 * ask instead of assuming.
 */
function meansExercise(raw: RawAction[], sentence: string, ids: (string | null)[]): boolean {
  return (
    exercisesNamed(sentence).length === 0 &&
    raw.every((action) => !("exercise_id" in action) || action.exercise_id === null || ids.includes(action.exercise_id))
  );
}
