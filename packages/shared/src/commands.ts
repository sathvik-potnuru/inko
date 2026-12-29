import type { Action, Control, Question, PastQuestion } from "./actions";

/**
 * What the server and the app say to each other about one command.
 *
 * These types live in `shared` so that both sides use the same definition. If
 * the server renames a field, the app stops compiling instead of breaking at
 * the gym.
 */

/**
 * Languages a person can choose, using Sarvam's codes. These are the ones our
 * plan covers in the whole voice loop. "unknown" lets Saaras work it out.
 */
export const SPEECH_LANGUAGES = [
  "unknown", "hi-IN", "en-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN",
  "mr-IN", "bn-IN", "gu-IN", "pa-IN", "od-IN",
] as const;
export type SpeechLanguage = (typeof SPEECH_LANGUAGES)[number];

/**
 * What the app already knows, sent with each command so that "nahi, 10 reps"
 * can mean the last set. It holds no name or user ID on purpose.
 */
export interface CommandContext {
  /** Ticked sets in the current workout. */
  today: Array<{ exercise_id: string; sets: number }>;
  goals: Array<{ kind: "day_sets" | "week_days"; exercise_id: string | null; target: number }>;
  /** The last thing logged by voice, if it can still be changed. */
  last_command: { exercise_id: string; sets_added: number } | null;
  /** Set when Inko is waiting for a missing number, or for the right exercise after "not this one". */
  inko_just_asked: "reps" | "weight" | "exercise" | null;
  /**
   * The exercise open on the screen, so "12 kilos, 8 reps" needs no name. "custom" is
   * one of the person's own, which the server doesn't know.
   */
  open_exercise: string | null;
  /** What a number means when nobody says "kilo" or "pound". */
  unit: "kg" | "lb";
}

/** Every problem the app needs to show a message for. */
export type CommandErrorCode =
  | "bad_request" // the app sent something malformed: a bug, not the user's fault
  | "login_required" // no token, or one that is fake or expired
  | "daily_limit" // this person, or everyone together, used today's voice
  | "no_speech" // nothing was heard
  | "too_long" // the clip is over 30 seconds
  | "not_understood" // we have the words, but 105B gave no usable action
  | "sarvam_busy" // Sarvam is slow or down, so trying again may work
  | "voice_unavailable"; // our key or credits have a problem, so retrying won't help

/** Sent when a command was heard and understood. */
export interface CommandResult {
  /** Made by the app, so a retry can be recognised as the same command. */
  id: string;
  /** What the person said, for example "Bench 60 kilo, 8 reps ho gaye". */
  transcript: string;
  /** Detected language such as "hi-IN", or null if typed or not detected. */
  lang: string | null;
  /** What to do, in order. Empty when `question` is set. */
  actions: Action[];
  /** Set when Inko must ask first. Nothing should be saved in that case. */
  question: Question | null;
  /** Set for "skip rest" or "next exercise". Then there are no actions and no question. */
  control?: Control;
  /** Set for a question from "Ask Inko" (`mode=ask`). Then there are no actions and no question. */
  asked?: PastQuestion;
  /**
   * More about a question. An older app ignores it and shows the question.
   * "rest": the sentence was about the rest timer, so the app can say which words work.
   * "exercise": the last exercise was wrong and we don't know the right one, so the app
   * asks for just its name.
   */
  hint?: "rest" | "exercise";
  /** How long each step took. We need this to reach the 3 second target. `llm` includes the double-check. */
  timings_ms: { stt: number; llm: number };
}

/**
 * Languages Inko answers in, with the codes the app uses for a chosen language. Odia is
 * "or" here, but "od-IN" for Sarvam (see bulbul.ts and replyLanguage).
 */
export const REPLY_LANGUAGES = ["en", "hi", "te", "ta", "kn", "ml", "mr", "bn", "gu", "pa", "or"] as const;
export type ReplyLang = (typeof REPLY_LANGUAGES)[number];

/** Voices a person can choose for Inko's replies. */
export const VOICES = ["male", "female"] as const;
export type Voice = (typeof VOICES)[number];

/** Longer than any reply about a few exercises, and it limits what one request costs. */
export const MAX_SPEECH_LENGTH = 500;

/** Asks the server to read one reply aloud. The answer is an MP3, or a CommandError. */
export interface SpeechRequest {
  text: string;
  lang: ReplyLang;
  voice: Voice;
}

/** Sent when a command could not be handled. */
export interface CommandError {
  error: { code: CommandErrorCode };
  /** Included once we have it, so the person's words are never lost. */
  transcript?: string;
}
