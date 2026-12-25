/**
 * What the server and the app say to each other about one spoken command.
 *
 * These types live in `shared` so that both sides use the same definition. If
 * the server renames a field, the app stops compiling instead of breaking at
 * the gym.
 */

/** Every problem the app needs to show a message for. */
export type CommandErrorCode =
  | "bad_request" // the app sent something malformed: a bug, not the user's fault
  | "no_speech" // nothing was heard
  | "too_long" // the clip is over 30 seconds
  | "sarvam_busy" // Sarvam is slow or down, so trying again may work
  | "voice_unavailable"; // our key or credits have a problem, so retrying won't help

/** Sent when a clip was understood as speech. */
export interface CommandResult {
  /** Made by the app, so a retry can be recognised as the same command. */
  id: string;
  /** What the person said, for example "Bench 60 kilo, 8 reps ho gaye". */
  transcript: string;
  /** Detected language such as "hi-IN", or null if Saaras could not tell. */
  lang: string | null;
  /** How long each step took. We need this to reach the 3 second target. */
  timings_ms: { stt: number };
}

/** Sent when a command could not be handled. */
export interface CommandError {
  error: { code: CommandErrorCode };
}
