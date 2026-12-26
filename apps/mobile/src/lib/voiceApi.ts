/**
 * Sends a voice clip to Inko's own server (apps/api), which asks Sarvam. The
 * app never talks to Sarvam itself: that needs a secret key, and anyone can
 * read a key out of an app.
 */
import type { CommandContext, CommandError, CommandErrorCode, CommandResult, ReplyLang, SpeechRequest } from "@inko/shared";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { newId } from "./id";
import { readClip } from "./readClip";

const API_PORT = 8790;
/** Longer than a slow gym connection needs, but not so long that people give up. */
const TIMEOUT_MS = 20_000;
/** A reply that comes later than this is no longer useful. */
const SPEECH_TIMEOUT_MS = 5000;

/**
 * Finds the voice server. A released app must set EXPO_PUBLIC_API_URL. While
 * developing, the server runs on the same computer that serves the app.
 *
 * @returns the address without a slash at the end, or null if voice isn't set up
 */
function findServer(): string | null {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/+$/, "");
  if (!__DEV__) return null;
  // On a phone, "localhost" is the phone itself, so use the computer's address.
  const host = Platform.OS === "web" ? "localhost" : Constants.expoConfig?.hostUri?.split(":")[0];
  return host ? `http://${host}:${API_PORT}` : null;
}

const SERVER = findServer();

/** False when no server address is set. The mic is hidden then. */
export const voiceAvailable = SERVER !== null;

export type VoiceReply =
  | { ok: true; result: CommandResult }
  | { ok: false; code: CommandErrorCode | "offline"; transcript?: string };

/**
 * Sends one recording and waits for what it means.
 *
 * Trying again is always safe: the server saves nothing, so a repeated request
 * can't log a set twice.
 *
 * @param uri where the recorder saved the clip
 * @param context what the current workout already holds
 */
export async function sendClip(uri: string, context: CommandContext): Promise<VoiceReply> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const form = new FormData();
    form.append("id", newId());
    form.append("audio", await readClip(uri), Platform.OS === "web" ? "clip" : "clip.m4a");
    form.append("context", JSON.stringify(context));
    const response = await fetch(`${SERVER}/v1/commands`, { method: "POST", body: form, signal: stop.signal });
    const body = (await response.json()) as CommandResult | CommandError;
    if ("error" in body) return { ok: false, code: body.error.code, transcript: body.transcript };
    return { ok: true, result: body };
  } catch {
    return { ok: false, code: "offline" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Asks the server to read a reply aloud.
 *
 * @param cancel stops the request when the reply isn't wanted any more
 * @returns the MP3, or null if it failed, was cancelled or took too long
 */
export async function fetchSpeech(text: string, lang: ReplyLang, cancel: AbortSignal): Promise<ArrayBuffer | null> {
  const stop = new AbortController();
  const abort = () => stop.abort();
  const timer = setTimeout(abort, SPEECH_TIMEOUT_MS);
  cancel.addEventListener("abort", abort);
  try {
    const response = await fetch(`${SERVER}/v1/speech`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang } satisfies SpeechRequest),
      signal: stop.signal,
    });
    return response.ok ? await response.arrayBuffer() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    cancel.removeEventListener("abort", abort);
  }
}
