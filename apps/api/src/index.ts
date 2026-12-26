import {
  SPEECH_LANGUAGES,
  type CommandError,
  type CommandErrorCode,
  type CommandResult,
} from "@inko/shared";
import { Hono } from "hono";
import { z } from "zod";
import { checkActions } from "./actions/check";
import { SarvamError } from "./sarvam/client";
import { chooseActions, EMPTY_CONTEXT } from "./sarvam/llm";
import { transcribe } from "./sarvam/saaras";

/** Secrets that Cloudflare passes in. They never reach the app or the repo. */
interface Env {
  SARVAM_API_KEY?: string;
}

// 30 seconds of uncompressed stereo audio is about 5.8 MB. Phones and browsers
// send compressed clips that are far smaller, so 6 MB blocks only misuse.
const MAX_AUDIO_BYTES = 6 * 1024 * 1024;
// Longer than anyone says in 30 seconds, and it limits what one request costs.
const MAX_TEXT_LENGTH = 500;

const HTTP_STATUS = {
  bad_request: 400,
  no_speech: 422,
  too_long: 413,
  not_understood: 422,
  sarvam_busy: 503,
  voice_unavailable: 503,
} as const satisfies Record<CommandErrorCode, number>;

const app = new Hono<{ Bindings: Env }>();

/** Lets us check that the server is up without using Sarvam credits. */
app.get("/health", (c) => c.json({ ok: true }));

/**
 * Handles one command, sent as a form with `id` (a UUID) and either `audio` or
 * `text`. Typed text skips Saaras, then follows exactly the same steps. Audio
 * can come with `language`, one of SPEECH_LANGUAGES.
 *
 * The steps are: hear, understand, check. Saving and speaking the reply will be
 * added to this same route, so nothing is stored yet.
 *
 * TODO before deploying: login and daily limits. Without them, anyone with the
 * link could spend our Sarvam credits.
 */
app.post("/v1/commands", async (c) => {
  let transcript: string | undefined;
  const fail = (code: CommandErrorCode) =>
    c.json({ error: { code }, transcript } satisfies CommandError, HTTP_STATUS[code]);

  // A malformed body makes formData() throw. That's a bad request, not a crash.
  const form = await c.req.formData().catch(() => null);
  const id = z.uuid().safeParse(form?.get("id"));
  const audio = form?.get("audio");
  const text = form?.get("text");
  const language = z.enum(SPEECH_LANGUAGES).safeParse(form?.get("language") ?? "unknown");
  if (!id.success || !language.success) return fail("bad_request");

  const sarvam = { apiKey: c.env.SARVAM_API_KEY ?? "" };
  const startedAt = Date.now();
  try {
    let lang: string | null = null;
    if (audio instanceof File) {
      if (audio.size === 0) return fail("no_speech");
      if (audio.size > MAX_AUDIO_BYTES) return fail("too_long");
      const heard = await transcribe(audio, { ...sarvam, language: language.data });
      transcript = heard.text;
      lang = heard.lang;
    } else if (typeof text === "string" && text.trim()) {
      if (text.length > MAX_TEXT_LENGTH) return fail("too_long");
      transcript = text.trim();
    } else {
      return fail("bad_request");
    }
    const heardAt = Date.now();

    // TODO with the database: pass today's sets and the last command, so that
    // "10 more" and "nahi, 10 reps" know what they refer to.
    const context = EMPTY_CONTEXT;
    const suggested = await chooseActions(transcript, { ...sarvam, context });
    return c.json({
      id: id.data,
      transcript,
      lang,
      ...checkActions(suggested, transcript, context.last_command?.exercise_id),
      timings_ms: { stt: heardAt - startedAt, llm: Date.now() - heardAt },
    } satisfies CommandResult);
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    // Log the code and status only. What people say stays private.
    console.error("command_failed", { code: error.code, status: error.status });
    return fail(error.code);
  }
});

export default app;
