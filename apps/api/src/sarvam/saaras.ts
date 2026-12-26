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

export interface Transcript {
  text: string;
  lang: string | null;
}

export interface TranscribeOptions extends SarvamOptions {
  /** The person's own exercises, most used first. */
  personalExercises?: readonly string[];
  /** Sarvam says accuracy improves when this is set. Default: detect it. */
  language?: SpeechLanguage;
}

/**
 * Builds the hint words that help Saaras hear gym terms such as "lat pulldown".
 *
 * Personal exercises go first because the list is cut at 50, and the words a
 * person actually uses matter more than the end of our built-in list.
 *
 * @param personalExercises names the person added, most used first
 * @returns at most 50 unique names, each at most 64 characters
 */
export function buildKeyterms(personalExercises: readonly string[] = []): string[] {
  const names = [...personalExercises, ...EXERCISES.map((e) => e.name)]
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
  form.append("keyterms", JSON.stringify(buildKeyterms(options.personalExercises)));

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
