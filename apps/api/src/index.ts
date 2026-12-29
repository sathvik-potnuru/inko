import {
  EXERCISES,
  MAX_SPEECH_LENGTH,
  REPLY_LANGUAGES,
  SPEECH_LANGUAGES,
  VOICES,
  type CommandContext,
  type CommandError,
  type CommandErrorCode,
  type CommandResult,
  type PlanError,
  type PlanErrorCode,
  type MachineResult,
  type MealResult,
  type PhotoError,
  type PhotoErrorCode,
  type PlanResult,
  type ReportResult,
  type RoutineResult,
  type SpeechRequest,
} from "@inko/shared";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import { readAsk } from "./actions/ask";
import { mentionsRest, readControl } from "./actions/control";
import { checkToken } from "./auth";
import type { DailyUse } from "./dailyUse";
import { commandCredits, photoCredits, planCredits, speechCredits } from "./costs";
import { readLimit, voiceDay, voiceMonth, type VoiceUse } from "./limits";
import { speak } from "./sarvam/bulbul";
import { SarvamError } from "./sarvam/client";
import { sarvamKey } from "./sarvam/keys";
import { readFreeQuestion, soundsLikeQuestion } from "./sarvam/freeQuestion";
import { EMPTY_CONTEXT } from "./sarvam/llm";
import { machineFromPhoto, MAX_PHOTO_BYTES, mealFromPhoto, mealFromWords, readPhoto, reportFromPhoto } from "./sarvam/photos";
import { routineFromWords } from "./sarvam/routine";
import { transcribe } from "./sarvam/saaras";
import { checkPlanFile, MAX_PLAN_BYTES, readPlan } from "./sarvam/vision";
import { readPastQuestion } from "./sarvam/pastQuestion";
import { understand } from "./understand";

/** What Cloudflare passes in. The key is a secret; the rest is set in wrangler.jsonc. */
interface Env {
  /** Never reaches the app or the repo. */
  SARVAM_API_KEY?: string;
  /** Our Supabase project, which signs people's tokens. */
  SUPABASE_URL?: string;
  USER_DAILY_LIMIT?: string;
  TOTAL_DAILY_LIMIT?: string;
  USER_PLAN_LIMIT?: string;
  TOTAL_PLAN_LIMIT?: string;
  TOTAL_DAILY_CREDITS?: string;
  MONTHLY_LIMIT?: string;
  MONTHLY_PLAN_LIMIT?: string;
  USER_PHOTO_LIMIT?: string;
  TOTAL_PHOTO_LIMIT?: string;
  MONTHLY_PHOTO_LIMIT?: string;
  DAILY_USE?: DurableObjectNamespace<DailyUse>;
  /** "1" turns off the login check and limits. Only `npm run dev` sets it, never wrangler.jsonc. */
  DEV_SKIP_LOGIN?: string;
  /** The web app's address once it is online, such as "https://inko.pages.dev". Several are separated by commas. */
  APP_ORIGIN?: string;
}

// 30 seconds of uncompressed stereo audio is about 5.8 MB. Phones and browsers
// send compressed clips that are far smaller, so 6 MB blocks only misuse.
const MAX_AUDIO_BYTES = 6 * 1024 * 1024;
// Longer than anyone says in 30 seconds, and it limits what one request costs.
const MAX_TEXT_LENGTH = 500;

const HTTP_STATUS = {
  bad_request: 400,
  login_required: 401,
  daily_limit: 429,
  no_speech: 422,
  too_long: 413,
  not_understood: 422,
  sarvam_busy: 503,
  voice_unavailable: 503,
  bad_file: 415,
  no_plan: 422,
  not_found: 422,
} as const satisfies Record<PlanErrorCode | PhotoErrorCode, number>;

type App = { Bindings: Env; Variables: { userId: string } };

const app = new Hono<App>();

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
  inko_just_asked: z.enum(["reps", "weight", "exercise"]).nullable(),
  // Older apps don't send these two.
  open_exercise: z.union([exerciseId, z.literal("custom")]).nullable().default(null),
  unit: z.enum(["kg", "lb"]).default("kg"),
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

/**
 * Names of the exercises in the workout, from the optional `exercises` field. They only
 * help Saaras hear better, so anything malformed is ignored instead of refused.
 */
function readWorkoutExercises(field: string | File | null | undefined): string[] {
  if (typeof field !== "string") return [];
  const ids = new Set(field.split(","));
  return EXERCISES.filter((e) => ids.has(e.id)).map((e) => e.name);
}

// Browsers block a page from calling another address unless that address says
// yes. The web app runs on its own port, so it needs this. The Android app
// isn't a web page, so the rule doesn't apply there.
// This is not a login: it only stops other websites, not scripts.
// Each address must match in full. Allowing everything that ends in "pages.dev"
// would let in anyone's site, because Cloudflare gives those out for free.
const LOCAL_PAGE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
app.use(
  "/v1/*",
  cors({
    origin: (origin, c) => (LOCAL_PAGE.test(origin) || c.env.APP_ORIGIN?.split(",").includes(origin) ? origin : null),
    allowMethods: ["POST"],
  }),
);

/**
 * Runs before every voice route and refuses anyone without a real token, so
 * nothing they send is read and no credits are spent. It comes after the CORS
 * rule above, or the web app couldn't read the refusal.
 */
app.use("/v1/*", async (c, next) => {
  if (c.env.DEV_SKIP_LOGIN === "1") {
    c.set("userId", "dev");
    return next();
  }
  let userId: string | null;
  try {
    userId = await checkToken(c.req.header("Authorization"), c.env.SUPABASE_URL);
  } catch (error) {
    // Supabase's keys couldn't be downloaded. The token may be fine, so the app can try again.
    console.error("token_check_failed", { name: error instanceof Error ? error.name : "unknown" });
    return c.json({ error: { code: "sarvam_busy" } } satisfies CommandError, HTTP_STATUS.sarvam_busy);
  }
  if (!userId) return c.json({ error: { code: "login_required" } } satisfies CommandError, HTTP_STATUS.login_required);
  c.set("userId", userId);
  return next();
});

/**
 * Counts one use for this person today, and for everyone this month. Call it after checking the request, so
 * a malformed one doesn't count, and before Sarvam, so nothing is free.
 *
 * @param cost about how many Sarvam credits it needs
 * @returns false if a limit is reached
 */
async function withinLimits(c: Context<App>, use: VoiceUse, cost: number): Promise<boolean> {
  if (c.env.DEV_SKIP_LOGIN === "1") return true;
  if (!c.env.DAILY_USE) return false;
  const { env } = c;
  const [each, everyone, monthly] =
    use === "plans"
      ? [env.USER_PLAN_LIMIT, env.TOTAL_PLAN_LIMIT, env.MONTHLY_PLAN_LIMIT]
      : use === "photos"
        ? [env.USER_PHOTO_LIMIT, env.TOTAL_PHOTO_LIMIT, env.MONTHLY_PHOTO_LIMIT]
        : [env.USER_DAILY_LIMIT, env.TOTAL_DAILY_LIMIT, env.MONTHLY_LIMIT];
  const limits = {
    each: readLimit(each),
    everyone: readLimit(everyone),
    credits: readLimit(c.env.TOTAL_DAILY_CREDITS),
  };
  const now = Date.now();
  // The day first, so someone past their own limit can't use up the month for everyone.
  if (!(await c.env.DAILY_USE.getByName(voiceDay(now)).take(use, c.get("userId"), limits, cost))) return false;
  const allowed = await c.env.DAILY_USE.getByName(`month/${voiceMonth(now)}`).takeMonth(use, readLimit(monthly));
  // Worth knowing about, because voice stays off for everyone until next month or a higher limit.
  if (!allowed) console.warn("monthly_limit_reached", { use });
  return allowed;
}

/** The problems only a file can have never happen with a set by voice, but the types don't know that. */
const voiceCode = ({ code }: SarvamError): CommandErrorCode => (code === "bad_file" || code === "no_plan" || code === "not_found" ? "bad_request" : code);

/** Lets us check that the server is up without using Sarvam credits. */
app.get("/health", (c) => c.json({ ok: true }));

/**
 * Handles one command, sent as a form with `id` (a UUID) and either `audio` or
 * `text`. Typed text skips Saaras, then follows exactly the same steps. Audio
 * can come with `language`, one of SPEECH_LANGUAGES. `context` is JSON in the
 * CommandContext format, so that "nahi, 10 reps" knows what it refers to.
 * `exercises` is the ids of the exercises in the workout, with commas between them.
 * `double_check` is "on" or "off": whether Prism looks at the result before the
 * app saves it. Without it, the check is on.
 * `mode` is "ask" for "Ask Inko": the words are a question about past workouts and
 * never a set, and `asked` in the answer says what to look up.
 *
 * The steps are: hear, understand, check. The app saves the result on the
 * phone, so this server stores only how many commands each person sent today.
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
  const doubleCheck = z.enum(["on", "off"]).safeParse(form?.get("double_check") ?? "on");
  const mode = z.enum(["command", "ask"]).safeParse(form?.get("mode") ?? "command");
  if (!id.success || !language.success || !context || !doubleCheck.success || !mode.success) return fail("bad_request");

  const typed = typeof text === "string" ? text.trim() : "";
  if (audio instanceof File) {
    if (audio.size === 0) return fail("no_speech");
    if (audio.size > MAX_AUDIO_BYTES) return fail("too_long");
  } else if (!typed) {
    return fail("bad_request");
  } else if (typed.length > MAX_TEXT_LENGTH) {
    return fail("too_long");
  }
  if (!(await withinLimits(c, "commands", commandCredits(audio instanceof File ? audio.size : 0)))) return fail("daily_limit");

  const sarvam = { apiKey: sarvamKey(c.env) };
  const startedAt = Date.now();
  try {
    let lang: string | null = null;
    if (audio instanceof File) {
      const heard = await transcribe(audio, {
        ...sarvam,
        language: language.data,
        workoutExercises: readWorkoutExercises(form?.get("exercises")),
      });
      transcript = heard.text;
      lang = heard.lang;
    } else {
      transcript = typed;
    }
    const heardAt = Date.now();

    if (mode.data === "ask") {
      // Our own rules know the plainest questions. "This" needs an exercise on the screen, and here there is none.
      const known = readAsk(transcript);
      const asked =
        known?.type === "ask" && known.exercise !== "open"
          ? { about: known.about, exercise: known.exercise, muscle: known.muscle, period: known.period }
          : await readPastQuestion(transcript, sarvam);
      return c.json({
        id: id.data,
        transcript,
        lang,
        actions: [],
        ...(typeof asked === "string" ? { question: asked } : { question: null, asked }),
        timings_ms: { stt: heardAt - startedAt, llm: Date.now() - heardAt },
      } satisfies CommandResult);
    }

    // "Skip rest", "repeat" and "when did I last do this?" are read by our own code, so 105B isn't needed.
    const control = readControl(transcript) ?? readAsk(transcript);
    if (control) {
      return c.json({
        id: id.data,
        transcript,
        lang,
        actions: [],
        question: null,
        control,
        timings_ms: { stt: heardAt - startedAt, llm: 0 },
      } satisfies CommandResult);
    }

    const understood = await understand(transcript, context, {
      ...sarvam,
      // If `cached` stays near 0, something at the start of the prompt keeps changing.
      onUsage: (usage) => console.log("llm_usage", usage),
      doubleCheck: doubleCheck.data === "on",
      onScore: (score) => console.log("double_check", { score }),
    });
    // 105B can't change the timer, so whatever else it picked is wrong. It once read
    // "remove the rest" in Hindi as undo, which would have removed the last set.
    const lost = understood.question !== null || !understood.actions.some((a) => a.type === "log_sets");
    const help = lost && mentionsRest(transcript);
    // Nothing to save, but it may be a question our rules don't know.
    const stuck = understood.question === "off_topic" || understood.question === "unclear";
    const asked = stuck && !help && !understood.hint && soundsLikeQuestion(transcript) ? await readFreeQuestion(transcript, sarvam) : null;
    return c.json({
      id: id.data,
      transcript,
      lang,
      ...(asked?.type === "get_summary" ? { actions: [asked], question: null } : asked ? { actions: [], question: null, control: asked } : help ? { actions: [], question: "unclear", hint: "rest" } : understood),
      timings_ms: { stt: heardAt - startedAt, llm: Date.now() - heardAt },
    } satisfies CommandResult);
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    // Log the code and status only. What people say stays private.
    console.error("command_failed", { code: error.code, status: error.status });
    return fail(voiceCode(error));
  }
});

const speechSchema: z.ZodType<SpeechRequest> = z.object({
  text: z.string().trim().min(1).max(MAX_SPEECH_LENGTH),
  lang: z.enum(REPLY_LANGUAGES),
  // An app opened before voices existed doesn't send one. Without a default, it
  // would show replies but go silent after the server is updated.
  voice: z.enum(VOICES).default("male"),
});

/**
 * Reads one reply aloud, sent as JSON in the SpeechRequest format. The app
 * writes the reply, because only the app knows what was saved.
 */
app.post("/v1/speech", async (c) => {
  const fail = (code: CommandErrorCode) => c.json({ error: { code } } satisfies CommandError, HTTP_STATUS[code]);
  const request = speechSchema.safeParse(await c.req.json().catch(() => null));
  if (!request.success) return fail("bad_request");
  if (!(await withinLimits(c, "speech", speechCredits(request.data.text)))) return fail("daily_limit");
  const { text, lang, voice } = request.data;
  try {
    const audio = await speak(text, lang, voice, { apiKey: sarvamKey(c.env) });
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    console.error("speech_failed", { code: error.code, status: error.status });
    return fail(voiceCode(error));
  }
});

/**
 * Reads a workout plan from a photo, PDF or Word file, sent as a form with `file`. The
 * person checks the result in the app before it's used.
 *
 * Nothing about the file is saved or logged here. Sarvam keeps it for up to 8 days.
 */
app.post("/v1/plans", async (c) => {
  const fail = (code: PlanErrorCode) => c.json({ error: { code } } satisfies PlanError, HTTP_STATUS[code]);
  // Refuse a huge upload before reading it. The form adds a little around the file.
  if (Number(c.req.header("Content-Length") ?? 0) > MAX_PLAN_BYTES + 10_000) return fail("too_long");
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("bad_request");

  try {
    // Checked before it's counted, so a wrong file doesn't use up one of the day's plans.
    const checked = await checkPlanFile(file);
    if (!(await withinLimits(c, "plans", planCredits(checked.pages)))) return fail("daily_limit");
    return c.json((await readPlan(checked, { apiKey: sarvamKey(c.env) })) satisfies PlanResult);
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    console.error("plan_failed", { code: error.code, status: error.status });
    return fail(error.code === "not_found" ? "no_plan" : error.code);
  }
});

/** The two problems only a plan has, as the closest one a photo has. */
const photoCode = ({ code }: SarvamError): PhotoErrorCode => (code === "no_plan" ? "not_found" : code);

/**
 * Looks at one photo, sent as a form with `file` and `about`: "meal", "report" or
 * "machine". The app shows the answer for checking before anything is saved.
 *
 * Nothing about the photo is saved or logged here.
 */
app.post("/v1/photos", async (c) => {
  const fail = (code: PhotoErrorCode) => c.json({ error: { code } } satisfies PhotoError, HTTP_STATUS[code]);
  if (Number(c.req.header("Content-Length") ?? 0) > MAX_PHOTO_BYTES + 10_000) return fail("too_long");
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  const about = z.enum(["meal", "report", "machine"]).safeParse(form?.get("about"));
  if (!(file instanceof File) || !about.success) return fail("bad_request");
  try {
    const photo = await readPhoto(file);
    if (!(await withinLimits(c, "photos", photoCredits()))) return fail("daily_limit");
    const sarvam = { apiKey: sarvamKey(c.env) };
    const read = { meal: mealFromPhoto, report: reportFromPhoto, machine: machineFromPhoto }[about.data];
    return c.json((await read(photo, sarvam)) satisfies MealResult | ReportResult | MachineResult);
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    console.error("photo_failed", { about: about.data, code: error.code, status: error.status });
    return fail(photoCode(error));
  }
});

/**
 * A meal or a routine in the person's own words: a form with `audio` or `text`, and
 * `unit` for a routine. Each counts as one voice command.
 */
const fromWords = (path: string, read: (said: string, form: FormData, apiKey: string) => Promise<MealResult | RoutineResult>) =>
  app.post(path, async (c) => {
    let heard: string | undefined;
    const fail = (code: PhotoErrorCode) => c.json({ error: { code }, heard } satisfies PhotoError, HTTP_STATUS[code]);
    const form = await c.req.formData().catch(() => null);
    const audio = form?.get("audio");
    const text = form?.get("text");
    const typed = typeof text === "string" ? text.trim() : "";
    if (!form || (!(audio instanceof File) && !typed)) return fail("bad_request");
    if (typed.length > MAX_TEXT_LENGTH || (audio instanceof File && audio.size > MAX_AUDIO_BYTES)) return fail("too_long");
    if (audio instanceof File && audio.size === 0) return fail("no_speech");
    if (!(await withinLimits(c, "commands", commandCredits(audio instanceof File ? audio.size : 0)))) return fail("daily_limit");
    try {
      const apiKey = sarvamKey(c.env);
      heard = audio instanceof File ? (await transcribe(audio, { apiKey, language: "unknown", workoutExercises: [] })).text : typed;
      return c.json(await read(heard, form, apiKey));
    } catch (error) {
      if (!(error instanceof SarvamError)) throw error;
      console.error("words_failed", { path, code: error.code, status: error.status });
      return fail(photoCode(error));
    }
  });
fromWords("/v1/meals", (said, _, apiKey) => mealFromWords(said, { apiKey }));
fromWords("/v1/routines", (said, form, apiKey) => routineFromWords(said, form.get("unit") === "lb" ? "lb" : "kg", { apiKey }));

export default app;
