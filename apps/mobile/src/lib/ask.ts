/**
 * "Ask Inko": questions about past workouts from outside a workout, in the website's
 * search bar and on Progress.
 *
 * The server only says what was asked. The answer is worked out here, from the workouts on
 * this phone, so no number can be made up. Nothing here can change a workout.
 */
import type { CommandErrorCode, CommandResult, MuscleGroup, PastQuestion } from "@inko/shared";
import { lookUp, type AskData, type Found } from "./askAnswer";
import { exerciseById, MUSCLE_LABEL } from "./exercises";
import { doneSets, finished } from "./stats";
import type { Workout } from "./types";
import type { VoiceText } from "./voiceText";

/** An example to tap. We already know what it means, so it needs no server, credits or internet. */
export interface Suggestion {
  label: string;
  asks: PastQuestion;
}

const about = (what: PastQuestion["about"], rest: Partial<PastQuestion> = {}): PastQuestion => ({ about: what, exercise: null, muscle: null, period: "any", ...rest });

/** The exercise done with a weight in the most workouts. The newest wins a tie. */
function favourite(workouts: Workout[]): string | null {
  const times = new Map<string, number>();
  for (const w of workouts) {
    const lifted = w.exercises.filter((e) => doneSets(e.sets).some((set) => set.type !== "warmup" && set.weightKg));
    for (const id of new Set(lifted.map((e) => e.exerciseId))) times.set(id, (times.get(id) ?? 0) + 1);
  }
  // Sorting keeps the order of equals, and the newest workout was counted first.
  return [...times].sort(([, a], [, b]) => b - a)[0]?.[0] ?? null;
}

/** The muscle that was trained before but has waited longest. */
function waitedLongest(workouts: Workout[]): MuscleGroup | null {
  const seen = new Set<MuscleGroup>();
  for (const w of workouts) {
    for (const e of w.exercises) {
      const muscle = exerciseById(e.exerciseId).muscleGroup;
      if (muscle !== "cardio" && doneSets(e.sets).length > 0) seen.add(muscle);
    }
  }
  return [...seen].at(-1) ?? null;
}

/**
 * Examples made from the person's own workouts, so each one has a real answer. They also
 * show what Inko can be asked, because a box that says "ask anything" would let people down.
 *
 * @returns up to five, or none before the first workout
 */
export function suggestions(data: AskData, text: VoiceText, now = new Date()): Suggestion[] {
  const past = finished(data.workouts).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  if (past.length === 0) return [];
  const exercise = favourite(past);
  const muscle = waitedLongest(past);
  const list: Suggestion[] = [
    { label: "How am I doing this week?", asks: about("summary", { period: "week" }) },
    { label: "Show my last workout", asks: about("done") },
  ];
  if (exercise) list.push({ label: `Is my ${exerciseById(exercise).name.toLowerCase()} improving?`, asks: about("progress", { exercise }) });
  if (muscle) list.push({ label: `When did I last train ${MUSCLE_LABEL[muscle].toLowerCase()}?`, asks: about("last", { muscle }) });
  list.push({ label: "How much did I lift this month?", asks: about("volume", { period: "month" }) });
  return list.filter((q) => lookUp(q.asks, data, text, now).ok);
}

/** These replies are about using the page, so they're in English like its buttons, and never spoken. */
const only = (message: string): Found => ({ ok: false, message, speech: "", details: null });
export const WHAT_TO_ASK = "I can only look up your past workouts. Try one of these.";
export const TRY_ANOTHER_TIME = "I couldn't tell which time you mean. Try “last week” or “in November”.";
export const NAME_IT = "Which exercise? Ask again with its name.";

/** Answers a typed or spoken question from what the server understood. Nothing here can change a workout. */
export function respond({ asked, question }: CommandResult, data: AskData, text: VoiceText, now = new Date()): Found {
  if (asked) return lookUp(asked, data, text, now);
  return only(question === "which_exercise" ? NAME_IT : question === "unclear" ? TRY_ANOTHER_TIME : WHAT_TO_ASK);
}

/** What to show when no answer came back. */
export const ASK_PROBLEMS: Record<CommandErrorCode | "offline", string> = {
  bad_request: "That couldn't be read. Try again.",
  login_required: "Inko couldn't check your login. Try again, or look in Me.",
  daily_limit: "You've reached today's limit for asking. The examples still work.",
  no_speech: "I didn't hear anything. Try again, or type it.",
  too_long: "That's too long. Ask one thing at a time.",
  not_understood: WHAT_TO_ASK,
  sarvam_busy: "Inko is slow right now. Try again in a moment.",
  voice_unavailable: "Asking isn't working right now. The examples still work.",
  offline: "Can't reach Inko. The examples still work.",
};

const QUESTION =
  /\?|^\s*(?:when|what|what's|whats|which|how|did i|have i|am i|show me|tell me)(?![\p{L}\p{M}])/iu;
/** Exercise names are in English letters, so anything in another script is meant for Inko. */
const OTHER_SCRIPT = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;

/** Whether Enter in the search bar should ask Inko instead of looking for an exercise. */
export const soundsLikeAQuestion = (typed: string): boolean => QUESTION.test(typed) || OTHER_SCRIPT.test(typed);
