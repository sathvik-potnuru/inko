/**
 * Says Inko's replies aloud. The reply is always on screen too, so if the voice
 * fails or is slow, Inko just stays quiet. Me has a switch to turn the voice off,
 * and a choice of voices.
 */
import { MAX_SPEECH_LENGTH, type ReplyLang } from "@inko/shared";
import { useStore } from "../store";
import { playClip, stopClip } from "./speaker";
import { fetchSpeech } from "./voiceApi";

export { unlockSpeaker } from "./speaker";

/** The reply being fetched or played. Only the newest one may make a sound. */
let latest: AbortController | null = null;

/** Resolves when Inko has finished talking, was stopped, or couldn't talk at all. */
export async function say(text: string, lang: ReplyLang): Promise<void> {
  hush();
  const { speakReplies, voice } = useStore.getState();
  if (!speakReplies || !text || text.length > MAX_SPEECH_LENGTH) return;
  const mine = new AbortController();
  latest = mine;
  try {
    const mp3 = await fetchSpeech({ text, lang, voice }, mine.signal);
    if (mp3 && !mine.signal.aborted) await playClip(mp3);
  } catch {
    // The browser or phone refused to play it.
  }
}

/** Stops talking, and drops a reply that is still on its way. */
export function hush(): void {
  latest?.abort();
  latest = null;
  stopClip();
}
