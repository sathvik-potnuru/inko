/**
 * Sends a voice clip to Inko's own server (apps/api), which asks Sarvam. The
 * app never talks to Sarvam itself: that needs a secret key, and anyone can
 * read a key out of an app.
 */
import type { CommandContext, CommandError, CommandErrorCode, CommandResult, MachineResult, MealResult, PhotoAbout, PhotoError, PhotoErrorCode, PlanError, PlanErrorCode, PlanResult, ReportResult, RoutineResult, SpeechRequest } from "@inko/shared";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { newId } from "./id";
import type { PlanFileType } from "./planFile";
import { readClip } from "./readClip";
import { ensureLogin, renewToken, SignedOut } from "./supabase";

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
 * Sends a request with the person's token. The server refuses requests without
 * one. If it refuses ours, the token may have just expired or been replaced, so
 * we renew it and try once more.
 *
 * @throws {SignedOut} if this phone's account has to sign in again
 */
async function post(path: string, body: FormData | string, signal: AbortSignal): Promise<Response> {
  // Supabase's own requests don't stop at our time limit, so stop waiting for them.
  const timeUp = new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(new Error("Took too long")));
  });
  const send = (token: string | undefined) =>
    fetch(`${SERVER}${path}`, {
      method: "POST",
      headers: {
        // For a form, fetch adds Content-Type itself, with the boundary it needs.
        ...(typeof body === "string" ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body,
      signal,
    });

  const login = await Promise.race([ensureLogin(), timeUp]);
  const response = await send(login?.token);
  if (response.status !== 401) return response;
  const renewed = await Promise.race([renewToken(), timeUp]);
  return renewed ? send(renewed) : response;
}

/**
 * Sends one recording and waits for what it means.
 *
 * Trying again is always safe: the server saves nothing, so a repeated request
 * can't log a set twice.
 *
 * @param uri where the recorder saved the clip
 * @param context what the current workout already holds
 * @param doubleCheck true to have Inko ask when it isn't sure what was meant
 * @param exerciseIds the workout's exercises, so their names are heard better
 */
export async function sendClip(uri: string, context: CommandContext, doubleCheck: boolean, exerciseIds: readonly string[] = []): Promise<VoiceReply> {
  return command({ clip: uri }, context, doubleCheck, exerciseIds);
}

/**
 * Sends a question about past workouts, asked outside a workout. The server only says what
 * was asked. There is no set to check, so it skips the double-check.
 */
export const sendQuestion = (words: Words, unit: "kg" | "lb", exerciseIds: readonly string[]): Promise<VoiceReply> =>
  command(words, { today: [], goals: [], last_command: null, inko_just_asked: null, open_exercise: null, unit }, false, exerciseIds, "ask");

async function command(words: Words, context: CommandContext, doubleCheck: boolean, exerciseIds: readonly string[], mode: "command" | "ask" = "command"): Promise<VoiceReply> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const form = await wordsForm(words);
    form.append("id", newId());
    form.append("context", JSON.stringify(context));
    form.append("double_check", doubleCheck ? "on" : "off");
    form.append("exercises", exerciseIds.join(","));
    form.append("mode", mode);
    const response = await post("/v1/commands", form, stop.signal);
    const body = (await response.json()) as CommandResult | CommandError;
    if ("error" in body) return { ok: false, code: body.error.code, transcript: body.transcript };
    return { ok: true, result: body };
  } catch (error) {
    return { ok: false, code: error instanceof SignedOut ? "login_required" : "offline" };
  } finally {
    clearTimeout(timer);
  }
}

export type PlanReply = { ok: true; result: PlanResult } | { ok: false; code: PlanErrorCode | "offline" };

/** Reading a page takes Sarvam a while. The server gives up a little before this. */
const PLAN_TIMEOUT_MS = 110_000;

/**
 * Sends a photo, PDF or Word file of a workout plan and waits until it's read.
 *
 * @param file already checked by checkPlanFile, because each page costs credits
 * @param cancel stops waiting when the person leaves
 */
export async function sendPlan(file: Blob, type: PlanFileType, cancel: AbortSignal): Promise<PlanReply> {
  const stop = new AbortController();
  const abort = () => stop.abort();
  const timer = setTimeout(abort, PLAN_TIMEOUT_MS);
  cancel.addEventListener("abort", abort);
  try {
    const form = new FormData();
    form.append("file", file, `plan.${type}`);
    const response = await post("/v1/plans", form, stop.signal);
    const body = (await response.json()) as PlanResult | PlanError;
    return "error" in body ? { ok: false, code: body.error.code } : { ok: true, result: body };
  } catch (error) {
    return { ok: false, code: error instanceof SignedOut ? "login_required" : "offline" };
  } finally {
    clearTimeout(timer);
    cancel.removeEventListener("abort", abort);
  }
}

export type ScanReply<T> = { ok: true; result: T } | { ok: false; code: PhotoErrorCode | "offline"; heard?: string };
/** A little longer than the server waits for Sarvam. */
const SCAN_TIMEOUT_MS = 50_000;

async function scan<T extends object>(path: string, form: FormData, cancel: AbortSignal): Promise<ScanReply<T>> {
  const stop = new AbortController();
  const abort = () => stop.abort();
  const timer = setTimeout(abort, SCAN_TIMEOUT_MS);
  cancel.addEventListener("abort", abort);
  try {
    const response = await post(path, form, stop.signal);
    const body = (await response.json()) as T | PhotoError;
    return "error" in body ? { ok: false, code: body.error.code, heard: body.heard } : { ok: true, result: body as T };
  } catch (error) {
    return { ok: false, code: error instanceof SignedOut ? "login_required" : "offline" };
  } finally {
    clearTimeout(timer);
    cancel.removeEventListener("abort", abort);
  }
}

interface PhotoResults {
  meal: MealResult;
  report: ReportResult;
  machine: MachineResult;
}
/** Sends one photo, already made smaller, and waits for what's in it. */
export async function sendPhoto<A extends PhotoAbout>(about: A, uri: string, cancel: AbortSignal): Promise<ScanReply<PhotoResults[A]>> {
  const form = new FormData();
  form.append("about", about);
  form.append("file", await readClip(uri), "photo.jpg");
  return scan(`/v1/photos`, form, cancel);
}

/** What someone said or typed: a recording's address, or text. */
export type Words = { clip: string } | { text: string };
async function wordsForm(words: Words): Promise<FormData> {
  const form = new FormData();
  if ("text" in words) form.append("text", words.text);
  else form.append("audio", await readClip(words.clip), Platform.OS === "web" ? "clip" : "clip.m4a");
  return form;
}
export const sendMeal = async (words: Words, cancel: AbortSignal): Promise<ScanReply<MealResult>> => scan("/v1/meals", await wordsForm(words), cancel);
export async function sendRoutine(words: Words, unit: "kg" | "lb", cancel: AbortSignal): Promise<ScanReply<RoutineResult>> {
  const form = await wordsForm(words);
  form.append("unit", unit);
  return scan("/v1/routines", form, cancel);
}

/**
 * Asks the server to read a reply aloud.
 *
 * @param cancel stops the request when the reply isn't wanted any more
 * @returns the MP3, or null if it failed, was cancelled or took too long
 */
export async function fetchSpeech(request: SpeechRequest, cancel: AbortSignal): Promise<ArrayBuffer | null> {
  const stop = new AbortController();
  const abort = () => stop.abort();
  const timer = setTimeout(abort, SPEECH_TIMEOUT_MS);
  cancel.addEventListener("abort", abort);
  try {
    const response = await post("/v1/speech", JSON.stringify(request), stop.signal);
    return response.ok ? await response.arrayBuffer() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    cancel.removeEventListener("abort", abort);
  }
}
