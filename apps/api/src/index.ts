import {
  EXERCISES,
  MAX_SPEECH_LENGTH,
  REPLY_LANGUAGES,
  SPEECH_LANGUAGES,
  type CommandContext,
  type CommandError,
  type CommandErrorCode,
  type CommandResult,
  type SpeechRequest,
} from "@inko/shared";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import { speak } from "./sarvam/bulbul";
import { SarvamError } from "./sarvam/client";
import { EMPTY_CONTEXT } from "./sarvam/llm";
import { transcribe } from "./sarvam/saaras";
import { understand } from "./understand";

/** Secrets that Cloudflare passes in. They never reach the app or the repo. */
interface Env {
  SARVAM_API_KEY?: string;
  /** The web app's address once it is online, such as "https://inko.pages.dev". */
  APP_ORIGIN?: string;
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

const exerciseId = z.enum(EXERCISES.map((e) => e.id) as [string, ...string[]]);

/** The context comes from the app, so it is checked like any other input. */
const contextSchema: z.ZodType<CommandContext> = z.object({
  today: z.array(z.object({ exercise_id: exerciseId, sets: z.int().min(1).max(200) })).max(50),
  goals: z
    .array(
      z.object({
        kind: z.enum(["day_sets", "week_days"]),
        exercise_id: exerciseId.nullable(),
        target: z.int().min(1).max(50),
      }),
    )
    .max(20),
  last_command: z.object({ exercise_id: exerciseId, sets_added: z.int().min(1).max(200) }).nullable(),
  inko_just_asked: z.enum(["reps", "weight"]).nullable(),
});

/** Reads the optional `context` field. Returns null if it is malformed. */
function readContext(field: string | File | null | undefined): CommandContext | null {
  if (field === null || field === undefined) return EMPTY_CONTEXT;
  if (typeof field !== "string") return null;
  try {
    return contextSchema.safeParse(JSON.parse(field)).data ?? null;
  } catch {
    return null;
  }
}

// Browsers block a page from calling another address unless that address says
// yes. The web app runs on its own port, so it needs this. The Android app
// isn't a web page, so the rule doesn't apply there.
// This is not a login: it only stops other websites, not scripts.
const LOCAL_PAGE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
app.use(
  "/v1/*",
  cors({
    origin: (origin, c) => (LOCAL_PAGE.test(origin) || origin === c.env.APP_ORIGIN ? origin : null),
    allowMethods: ["POST"],
  }),
);

/** Lets us check that the server is up without using Sarvam credits. */
app.get("/health", (c) => c.json({ ok: true }));

/**
 * Handles one command, sent as a form with `id` (a UUID) and either `audio` or
 * `text`. Typed text skips Saaras, then follows exactly the same steps. Audio
 * can come with `language`, one of SPEECH_LANGUAGES. `context` is JSON in the
 * CommandContext format, so that "nahi, 10 reps" knows what it refers to.
 *
 * The steps are: hear, understand, check. The app saves the result on the
 * phone, so this server stores nothing.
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
  const context = readContext(form?.get("context"));
  if (!id.success || !language.success || !context) return fail("bad_request");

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

    const understood = await understand(transcript, context, {
      ...sarvam,
      // If `cached` stays near 0, something at the start of the prompt keeps changing.
      onUsage: (usage) => console.log("llm_usage", usage),
    });
    return c.json({
      id: id.data,
      transcript,
      lang,
      ...understood,
      timings_ms: { stt: heardAt - startedAt, llm: Date.now() - heardAt },
    } satisfies CommandResult);
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    // Log the code and status only. What people say stays private.
    console.error("command_failed", { code: error.code, status: error.status });
    return fail(error.code);
  }
});

const speechSchema: z.ZodType<SpeechRequest> = z.object({
  text: z.string().trim().min(1).max(MAX_SPEECH_LENGTH),
  lang: z.enum(REPLY_LANGUAGES),
});

/**
 * Reads one reply aloud, sent as JSON in the SpeechRequest format. The app
 * writes the reply, because only the app knows what was saved.
 *
 * TODO before deploying: the same login and daily limits as /v1/commands. This
 * route speaks any short text, so without them strangers could use it for free.
 */
app.post("/v1/speech", async (c) => {
  const fail = (code: CommandErrorCode) => c.json({ error: { code } } satisfies CommandError, HTTP_STATUS[code]);
  const request = speechSchema.safeParse(await c.req.json().catch(() => null));
  if (!request.success) return fail("bad_request");
  try {
    const audio = await speak(request.data.text, request.data.lang, { apiKey: c.env.SARVAM_API_KEY ?? "" });
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    console.error("speech_failed", { code: error.code, status: error.status });
    return fail(error.code);
  }
});

export default app;
