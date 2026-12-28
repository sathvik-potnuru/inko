/**
 * "Ask Inko": questions about past workouts from outside a workout, in the website's
 * search bar and on Progress.
 *
 * The server only says what was asked. The answer is worked out here, from the workouts on
 * this phone, so no number can be made up. Nothing here can change a workout.
 */
import type { CommandErrorCode, CommandResult, Control, MuscleGroup } from "@inko/shared";
import { exerciseById, MUSCLE_LABEL } from "./exercises";
import { answer, summary, type Answer } from "./history";
import { doneSets, finished } from "./stats";
import type { Unit, Workout } from "./types";
import type { VoiceText } from "./voiceText";

type Lookup = Extract<Control, { type: "ask" }>;

/** An example to tap. We already know what it means, so it needs no server, credits or internet. */
export interface Suggestion {
  label: string;
  /** "week" is "How am I doing?". */
  asks: Lookup | "week";
}

/** What an answer is worked out from. */
export interface AskData {
  workouts: Workout[];
  active: Workout | null;
  weeklyGoal: number;
  unit: Unit;
}

const lookup = (about: Lookup["about"], rest: Partial<Lookup> = {}): Lookup => ({ type: "ask", about, exercise: null, muscle: null, period: "any", ...rest });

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
 * @returns up to four, or none before the first workout
 */
export function suggestions(data: AskData, text: VoiceText, now = new Date()): Suggestion[] {
  const past = finished(data.workouts).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  if (past.length === 0) return [];
  const exercise = favourite(past);
  const muscle = waitedLongest(past);
  const list: Suggestion[] = [{ label: "How am I doing this week?", asks: "week" }];
  if (exercise) list.push({ label: `What's my best ${exerciseById(exercise).name.toLowerCase()}?`, asks: lookup("best", { exercise }) });
  if (muscle) list.push({ label: `When did I last train ${MUSCLE_LABEL[muscle].toLowerCase()}?`, asks: lookup("last", { muscle }) });
  list.push({ label: "How many times did I train this month?", asks: lookup("count", { period: "month" }) });
  return list.filter((q) => lookUp(q.asks, data, text, now).ok);
}

/** Answers a question whose meaning is known. */
export function lookUp(asks: Suggestion["asks"], { workouts, active, weeklyGoal, unit }: AskData, text: VoiceText, now = new Date()): Answer {
  if (asks !== "week") return answer(asks, workouts, active, null, unit, text, now);
  const message = summary("week", workouts, active, weeklyGoal, text, now);
  return { ok: true, message, speech: message };
}

/** These replies are about using the page, so they're in English like its buttons, and never spoken. */
const only = (message: string): Answer => ({ ok: false, message, speech: "" });
export const WHAT_TO_ASK = "I can look up your past workouts. Try “When did I last train legs?”";
export const LOG_IN_WORKOUT = "To log or change a set, start a workout and tap the mic there.";
export const NAME_IT = "Which exercise? Ask again with its name.";

/**
 * Answers a typed or spoken question from what the server understood. Anything that would
 * change a workout is refused here, because no workout is open to see it happen.
 */
export function respond(result: CommandResult, data: AskData, text: VoiceText, now = new Date()): Answer {
  const { control, actions } = result;
  // "This" is the exercise on the screen, and here there is none.
  if (control?.type === "ask") return control.exercise === "open" ? only(NAME_IT) : lookUp(control, data, text, now);
  const [first] = actions;
  if (actions.length === 1 && first?.type === "get_summary") {
    const message = summary(first.period, data.workouts, data.active, data.weeklyGoal, text, now);
    return { ok: true, message, speech: message };
  }
  return only(control || actions.length > 0 ? LOG_IN_WORKOUT : WHAT_TO_ASK);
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
