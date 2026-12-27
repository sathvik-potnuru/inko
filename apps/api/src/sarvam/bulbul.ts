import type { ReplyLang, Voice } from "@inko/shared";
import { postToSarvam, type SarvamOptions } from "./client";

/**
 * Bulbul V4 Flash: reads one of Inko's replies aloud.
 * Docs: https://docs.sarvam.ai/api-reference/text-to-speech/convert
 *
 * It never decides what to say. The app writes the reply, so the numbers people
 * hear are the ones that were saved.
 */

/**
 * Bulbul's name for each voice. English and Hindi share one, so Inko is the same
 * person in both, and it reads English faster than the English voices we tried.
 * Bulbul has no Telugu version of these two.
 */
const SPEAKERS: Record<ReplyLang, Record<Voice, string>> = {
  en: { male: "shubh_hi_customer", female: "aparna_hi_customer" },
  hi: { male: "shubh_hi_customer", female: "aparna_hi_customer" },
  te: { male: "charan_te_companion", female: "sravani_te_companion" },
};

/**
 * Turns a short reply into speech.
 *
 * @param text what to say, with Hindi and Telugu in their own script
 * @param lang the language of the reply
 * @param voice the voice the person chose
 * @returns the MP3, which starts arriving before Bulbul has finished it
 * @throws {SarvamError} for every expected failure
 */
export async function speak(
  text: string,
  lang: ReplyLang,
  voice: Voice,
  options: SarvamOptions,
): Promise<ReadableStream | null> {
  const response = await postToSarvam(
    "/text-to-speech/stream",
    {
      text,
      language_code: `${lang}-IN`,
      speaker: SPEAKERS[lang][voice],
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
