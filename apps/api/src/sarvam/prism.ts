import { EXERCISES, type Action, type CommandContext } from "@inko/shared";
import { z } from "zod";
import { KG_PER_LB } from "../actions/check";
import { exercisesNamed } from "../actions/names";
import { postToSarvam, type SarvamOptions } from "./client";

/**
 * Sarvam Prism: a second opinion on what 105B understood, just before it's saved.
 * Docs: https://docs.sarvam.ai/api/token-factory/models/sarvam-prism
 *
 * check.ts makes sure that every number was said. It can't tell that 60 reps at
 * 8 kg is the wrong way round, or that the exercise is wrong. Prism can. It never
 * changes an entry: it only gives a score, and our code decides.
 *
 * docs/sarvam/PRISM.md has the tests behind the question and the cut-off.
 */

/**
 * Below this, Inko asks the person to say it again. In our tests almost every
 * right entry scored higher. A higher cut-off mostly adds needless questions.
 */
const ASK_BELOW = 0.15;

/** Prism usually answers in about 0.1 s. Nobody should wait long for a second opinion. */
const TIMEOUT_MS = 1000;

const responseSchema = z.object({ answers: z.object({ meant: z.object({ noul: z.number() }) }) });

const exercise = (id: string) => EXERCISES.find((e) => e.id === id)!;

/**
 * True if the app would save these actions. It explains by itself that goals,
 * summaries and timed exercises come later, and a question here would hide that.
 */
function canBeSaved(actions: Action[]): boolean {
  return actions.every((action) =>
    action.type === "log_sets" ? exercise(action.exercise_id).kind !== "duration" : action.type === "fix_last" || action.type === "undo_last",
  );
}

/**
 * True if no set has its reps yet, as in "Squat 80 kilo". Prism often doubts these
 * because something is missing. But nothing is finished yet: the app leaves the set
 * unticked and asks "How many reps?", so the person sees what we understood.
 *
 * If only some sets have no reps, the others would be saved, so Prism still looks.
 *
 * @param actions what we understood, after check.ts
 */
function waitsForReps(actions: Action[]): boolean {
  return actions.every((action) => action.type === "log_sets" && action.groups.every((group) => group.reps === null));
}

/**
 * What the app would save, in plain words. Our tests used exactly these, so test again after changing them.
 *
 * @param onScreen true if the sentence names no exercise, so a set is for the one on the screen.
 *   Prism can't check a name nobody said, and doubted right entries when it saw one.
 */
function inWords(action: Action, last: string, onScreen = false, unit: "kg" | "lb" = "kg"): string {
  // In the unit the person uses, so "135, 8 reps" in pounds matches "135 lb", not "61.23 kg".
  const weight = (kg: number) => (unit === "lb" ? `${Math.round((kg / KG_PER_LB) * 10) / 10} lb` : `${kg} kg`);
  switch (action.type) {
    case "log_sets": {
      const groups = action.groups.map(({ sets, reps, weight_kg }) =>
        [
          `${sets} set${sets > 1 ? "s" : ""}`,
          weight_kg === null ? "weight not said" : weight(weight_kg),
          reps === null ? "reps not said" : `${reps} reps${sets > 1 ? " each" : ""}`,
        ].join(", "),
      );
      const name = onScreen ? "the exercise on the screen" : exercise(action.exercise_id).name;
      return `${action.mode === "add" ? `Add new, already done: ${name}:` : `Set today's total for ${name} to:`} ${groups.join("; then ")}`;
    }
    case "fix_last": {
      const changes = [
        action.exercise_id && `exercise to ${exercise(action.exercise_id).name}`,
        action.sets !== null && `number of sets to ${action.sets}`,
        action.reps !== null && `reps to ${action.reps}`,
        action.weight_kg !== null && `weight to ${weight(action.weight_kg)}`,
      ];
      return `Change the earlier ${last} entry: ${changes.filter(Boolean).join(", ")}`;
    }
    case "undo_last":
      return `Delete the earlier ${last} entry`;
    default:
      return ""; // canBeSaved leaves out the others.
  }
}

/**
 * Asks Prism if this is what the person meant.
 *
 * If Prism is slow or down, the answer is yes and Inko works as it does without
 * it. A second opinion must never stop someone from logging a set.
 *
 * @param sentence what the person said or typed
 * @param actions what we understood, after check.ts
 * @param context what the app already knew
 * @param onScore called with the score, from 0 to 1, if Prism gave one
 * @returns false if Inko should ask instead of saving
 */
export async function soundsRight(
  sentence: string,
  actions: Action[],
  context: CommandContext,
  options: SarvamOptions,
  onScore?: (score: number) => void,
): Promise<boolean> {
  if (!canBeSaved(actions) || waitsForReps(actions)) return true;
  const last = context.last_command ? exercise(context.last_command.exercise_id).name : "";
  const onScreen = Boolean(context.open_exercise) && exercisesNamed(sentence).length === 0;
  const entry = actions.map((action) => inWords(action, last, onScreen, context.unit)).join(". AND ");
  try {
    const response = await postToSarvam(
      "/v2/systemone",
      {
        model: "sarvam-prism",
        state: {
          speaker_said: inEnglishWords(sentence),
          earlier_entry: context.last_command ? `${context.last_command.sets_added} set(s) of ${last}` : "none",
          app_just_asked_for: context.inko_just_asked ?? "nothing",
        },
        questions: {
          meant: { type: "noul", instructions: `A gym app wants to save this: "${entry}". Is that exactly what the speaker meant?` },
        },
      },
      { ...options, timeoutMs: TIMEOUT_MS, tries: 1 },
    );
    const score = responseSchema.parse(await response.json()).answers.meant.noul;
    onScore?.(score);
    return score >= ASK_BELOW;
  } catch {
    return true;
  }
}

/**
 * Puts "one more" in English for Prism. "ek aur set 12 kilo 10 reps" is a plain
 * new set, but Prism scored it 0.15 to 0.40, against 0.52 for "one more set": it
 * may have read "ek" as one more number. 105B still gets the person's words.
 */
function inEnglishWords(sentence: string): string {
  return sentence.replace(/(?<![\p{L}\p{M}])(?:ek aur|aur ek|एक और|और एक)(?![\p{L}\p{M}])/giu, "one more");
}
