import type { CommandError, CommandErrorCode, CommandResult } from "@inko/shared";
import { Hono } from "hono";
import { z } from "zod";
import { SaarasError, transcribe } from "./sarvam/saaras";

/** Secrets that Cloudflare passes in. They never reach the app or the repo. */
interface Env {
  SARVAM_API_KEY?: string;
}

// 30 seconds of uncompressed stereo audio is about 5.8 MB. Phones and browsers
// send compressed clips that are far smaller, so 6 MB blocks only misuse.
const MAX_AUDIO_BYTES = 6 * 1024 * 1024;

const HTTP_STATUS = {
  bad_request: 400,
  no_speech: 422,
  too_long: 413,
  sarvam_busy: 503,
  voice_unavailable: 503,
} as const satisfies Record<CommandErrorCode, number>;

const app = new Hono<{ Bindings: Env }>();

/** Lets us check that the server is up without using Sarvam credits. */
app.get("/health", (c) => c.json({ ok: true }));

/**
 * Receives one spoken command as a form with `id` (a UUID) and `audio`.
 *
 * This is the "hear" step of the command pipeline. Choosing the action, saving
 * it and speaking the reply will be added to this same route.
 *
 * TODO before deploying: login and daily limits. Without them, anyone with the
 * link could spend our Sarvam credits.
 */
app.post("/v1/commands", async (c) => {
  const fail = (code: CommandErrorCode) =>
    c.json({ error: { code } } satisfies CommandError, HTTP_STATUS[code]);

  // A malformed body makes formData() throw. That's a bad request, not a crash.
  const form = await c.req.formData().catch(() => null);
  const id = z.uuid().safeParse(form?.get("id"));
  const audio = form?.get("audio");
  if (!id.success || !(audio instanceof File)) return fail("bad_request");
  if (audio.size === 0) return fail("no_speech");
  if (audio.size > MAX_AUDIO_BYTES) return fail("too_long");

  const startedAt = Date.now();
  try {
    const heard = await transcribe(audio, { apiKey: c.env.SARVAM_API_KEY ?? "" });
    return c.json({
      id: id.data,
      transcript: heard.text,
      lang: heard.lang,
      timings_ms: { stt: Date.now() - startedAt },
    } satisfies CommandResult);
  } catch (error) {
    if (!(error instanceof SaarasError)) throw error;
    // Log the code and status only. What people say stays private.
    console.error("saaras_failed", { code: error.code, status: error.status });
    return fail(error.code);
  }
});

export default app;
