import { EXERCISES, type SpeechLanguage } from "@inko/shared";
import { z } from "zod";
import { postToSarvam, SarvamError, type SarvamOptions } from "./client";

/**
 * Saaras V4: turns a short voice clip into text.
 * Docs: https://docs.sarvam.ai/api-reference-docs/speech-to-text/transcribe
 */

// Limits from Sarvam's docs. Going over either one fails the whole request.
const MAX_KEYTERMS = 50;
const MAX_KEYTERM_LENGTH = 64;

// We check only the fields we use, so new fields from Sarvam can't break us.
const responseSchema = z.object({
  transcript: z.string(),
  // The docs say this is always present, but Sarvam leaves it out for silence.
  language_code: z.string().nullish(),
});

/**
 * Built-in exercises whose names get a hint in every request. We have more names
 * than Saaras takes, so plain words it rarely mishears, such as "plank" and "sit-up",
 * are left out. Exercises in the person's workout always get a hint, listed here or not.
 */
const ALWAYS_HINTED = new Set([
  "flat_barbell_bench", "incline_barbell_bench", "flat_dumbbell_press", "incline_dumbbell_press", "decline_barbell_bench",
  "decline_dumbbell_press", "chest_fly", "cable_crossover", "pec_deck", "incline_dumbbell_fly", "dand", "deadlift", "barbell_row",
  "dumbbell_row", "lat_pulldown", "pull_up", "seated_cable_row", "t_bar_row", "straight_arm_pulldown", "back_squat", "front_squat",
  "romanian_deadlift", "leg_extension", "leg_curl", "calf_raise", "hip_thrust", "bulgarian_split_squat", "hack_squat", "goblet_squat",
  "sumo_deadlift", "stiff_legged_deadlift", "baithak", "overhead_press", "dumbbell_shoulder_press", "lateral_raise", "rear_delt_fly",
  "face_pull", "shrug", "arnold_press", "upright_row", "barbell_curl", "dumbbell_curl", "hammer_curl", "preacher_curl",
  "triceps_pushdown", "overhead_triceps_extension", "skull_crusher", "close_grip_bench", "triceps_kickback", "russian_twist",
]);

/**
 * Said alone far more often than the full name. Without it, Saaras heard "बेंच 65 किलो" as
 * "दे 65 kg" or "Decline 65 kg", because every hint with "bench" in it starts with another
 * word, and a set went to the wrong exercise.
 */
const SHORT_NAMES = ["Bench"];

export interface Transcript {
  text: string;
  lang: string | null;
}

export interface TranscribeOptions extends SarvamOptions {
  /** Names of the exercises in the person's workout, which they are most likely to say. */
  workoutExercises?: readonly string[];
  /** Sarvam says accuracy improves when this is set. Default: detect it. */
  language?: SpeechLanguage;
}

/**
 * Builds the hint words that help Saaras hear gym terms such as "lat pulldown".
 *
 * The workout's exercises go first because the list is cut at 50, and those are the
 * words the person is about to say. Short names come next.
 *
 * @param workoutExercises names of the exercises in the workout
 * @returns at most 50 unique names, each at most 64 characters
 */
export function buildKeyterms(workoutExercises: readonly string[] = []): string[] {
  const names = [...workoutExercises, ...SHORT_NAMES, ...EXERCISES.filter((e) => ALWAYS_HINTED.has(e.id)).map((e) => e.name)]
    .map((name) => name.trim())
    .filter((name) => name.length > 0 && name.length <= MAX_KEYTERM_LENGTH);
  return [...new Set(names)].slice(0, MAX_KEYTERMS);
}

/**
 * Turns a recorder's audio label into one listed in Sarvam's docs.
 *
 * Chrome says "audio/webm;codecs=opus", but the docs list plain "audio/webm".
 * Phones have several names for the same file, such as "audio/m4a", which the
 * docs list as "audio/mp4". Only the label changes. The audio itself is not converted.
 */
export function cleanAudioType(type: string): string {
  const base = (type.split(";")[0] ?? "").trim().toLowerCase();
  return ["audio/m4a", "audio/x-m4a", "audio/mp4a-latm"].includes(base) ? "audio/mp4" : base;
}

/**
 * Sends one clip to Saaras and returns what was said.
 *
 * @param audio a recording of up to 30 seconds
 * @returns the text and the detected language
 * @throws {SarvamError} for every expected failure
 */
export async function transcribe(audio: Blob, options: TranscribeOptions): Promise<Transcript> {
  const form = new FormData();
  form.append("file", audio.slice(0, audio.size, cleanAudioType(audio.type)), "clip");
  form.append("model", "saaras:v4");
  // "codemix" is for speech that mixes languages, such as Hinglish.
  form.append("mode", "codemix");
  form.append("language_code", options.language ?? "unknown");
  // Sarvam expects the list as one JSON string, not as repeated form fields.
  form.append("keyterms", JSON.stringify(buildKeyterms(options.workoutExercises)));

  const response = await postToSarvam("/speech-to-text", form, options).catch((error) => {
    // Sarvam uses the same code for every 400, so its message is the only way
    // to recognise a long clip. If the wording changes, this stays bad_request.
    if (error instanceof SarvamError && /limit of 30 seconds/i.test(error.detail)) {
      throw new SarvamError("too_long", error.status);
    }
    throw error;
  });

  const body = responseSchema.safeParse(await response.json().catch(() => null));
  if (!body.success) throw new SarvamError("sarvam_busy", response.status);

  const text = body.data.transcript.trim();
  if (!text) throw new SarvamError("no_speech", response.status);
  return { text, lang: body.data.language_code ?? null };
}
