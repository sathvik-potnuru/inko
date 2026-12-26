import type { ReplyLang } from "@inko/shared";
import { postToSarvam, type SarvamOptions } from "./client";

/**
 * Bulbul V4 Flash: reads one of Inko's replies aloud.
 * Docs: https://docs.sarvam.ai/api-reference/text-to-speech/convert
 *
 * It never decides what to say. The app writes the reply, so the numbers people
 * hear are the ones that were saved.
 */

/**
 * One voice for each language. All are male, because Inko's Hindi is written
 * that way ("करता हूँ"). To use a female voice, change those sentences too.
 */
const VOICES: Record<ReplyLang, { language_code: string; speaker: string }> = {
  en: { language_code: "en-IN", speaker: "shubh_enhi_companion" },
  hi: { language_code: "hi-IN", speaker: "shubh_hi_customer" },
  te: { language_code: "te-IN", speaker: "charan_te_companion" },
};

/**
 * Turns a short reply into speech.
 *
 * @param text what to say, with Hindi and Telugu in their own script
 * @param lang the language of the reply
 * @returns the MP3, which starts arriving before Bulbul has finished it
 * @throws {SarvamError} for every expected failure
 */
export async function speak(
  text: string,
  lang: ReplyLang,
  options: SarvamOptions,
): Promise<ReadableStream | null> {
  const response = await postToSarvam(
    "/text-to-speech/stream",
    {
      text,
      ...VOICES[lang],
      // Without a name, Sarvam uses the older v3, which refuses these voices.
      model: "bulbul:v4-flash",
      // A little brisk, so a reply doesn't eat into the rest. Still clear in all three languages.
      pace: 1.15,
      output_audio_codec: "mp3",
      speech_sample_rate: 24000,
      // Half the usual size. Speech still sounds clear, and it arrives sooner.
      output_audio_bitrate: "64k",
      // Reads "62.5" as a number instead of as separate digits.
      enable_preprocessing: true,
    },
    options,
  );
  return response.body;
}
