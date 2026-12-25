import { EXERCISES } from "@inko/shared";
import { z } from "zod";

/**
 * Saaras V4: turns a short voice clip into text.
 *
 * This is the only file that knows how Sarvam's speech-to-text API looks. The
 * rest of the server calls `transcribe()`, so an API change is fixed here only.
 * Docs: https://docs.sarvam.ai/api-reference-docs/speech-to-text/transcribe
 */

const SAARAS_URL = "https://api.sarvam.ai/speech-to-text";
const TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 400;

// Limits from Sarvam's docs. Going over either one fails the whole request.
const MAX_KEYTERMS = 50;
const MAX_KEYTERM_LENGTH = 64;

/** Sarvam's docs say these may succeed on a second try. 400, 402 and 403 won't. */
const RETRYABLE_STATUSES = [429, 500, 502, 503];

export type SaarasErrorCode =
  | "no_speech"
  | "too_long"
  | "bad_request"
  | "sarvam_busy"
  | "voice_unavailable";

/** A failure the caller can act on by checking `code`, not by reading text. */
export class SaarasError extends Error {
  constructor(
    readonly code: SaarasErrorCode,
    /** Sarvam's HTTP status, if it answered. Safe to log: no user speech in it. */
    readonly status?: number,
  ) {
    super(`Saaras failed: ${code}`);
    this.name = "SaarasError";
  }
}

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

export interface TranscribeOptions {
  apiKey: string;
  /** The person's own exercises, most used first. */
  personalExercises?: readonly string[];
  /** Replaced in tests, so they need no internet, key or credits. */
  fetchFn?: typeof fetch;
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
 * Phones may say "audio/m4a", which the docs list as "audio/mp4". Only the
 * label changes. The audio itself is not converted.
 */
export function cleanAudioType(type: string): string {
  const base = (type.split(";")[0] ?? "").trim().toLowerCase();
  return base === "audio/m4a" ? "audio/mp4" : base;
}

/**
 * Sends one clip to Saaras and returns what was said.
 *
 * It tries at most twice. More tries would leave someone waiting between sets,
 * and the app can offer its own Retry button.
 *
 * @param audio a recording of up to 30 seconds
 * @returns the text and the detected language
 * @throws {SaarasError} for every expected failure
 */
export async function transcribe(audio: Blob, options: TranscribeOptions): Promise<Transcript> {
  const { apiKey, personalExercises, fetchFn = fetch } = options;
  if (!apiKey) throw new SaarasError("voice_unavailable");

  const form = new FormData();
  form.append("file", audio.slice(0, audio.size, cleanAudioType(audio.type)), "clip");
  form.append("model", "saaras:v4");
  // "codemix" is for speech that mixes languages, such as Hinglish.
  form.append("mode", "codemix");
  // "unknown" makes Saaras detect the language, so users never have to pick one.
  form.append("language_code", "unknown");
  // Sarvam expects the list as one JSON string, not as repeated form fields.
  form.append("keyterms", JSON.stringify(buildKeyterms(personalExercises)));

  // We don't set Content-Type: fetch adds it with the boundary the form needs.
  const send = async (): Promise<Response> => {
    try {
      return await fetchFn(SAARAS_URL, {
        method: "POST",
        headers: { "api-subscription-key": apiKey },
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      // No connection, or no answer in time. We don't retry a timeout because
      // the person has already waited 10 seconds.
      throw new SaarasError("sarvam_busy");
    }
  };

  let response = await send();
  if (RETRYABLE_STATUSES.includes(response.status)) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    response = await send();
  }
  if (!response.ok) throw await toSaarasError(response);

  const body = responseSchema.safeParse(await response.json().catch(() => null));
  if (!body.success) throw new SaarasError("sarvam_busy", response.status);

  const text = body.data.transcript.trim();
  if (!text) throw new SaarasError("no_speech", response.status);
  return { text, lang: body.data.language_code ?? null };
}

/** Maps Sarvam's HTTP errors to the few cases our app treats differently. */
async function toSaarasError(response: Response): Promise<SaarasError> {
  const { status } = response;
  // 402 means no credits and 403 means a bad key. Only we can fix those.
  if (status === 402 || status === 403) return new SaarasError("voice_unavailable", status);
  if (status === 400) {
    // Sarvam uses the same code for every 400, so the message is the only way
    // to recognise a long clip. If the wording changes, we return bad_request.
    const message = await response.text().catch(() => "");
    return new SaarasError(/limit of 30 seconds/i.test(message) ? "too_long" : "bad_request", status);
  }
  return new SaarasError("sarvam_busy", status);
}
