import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../src/index";

const ID = "5f0c0f0e-6f0a-4c1e-9d55-0b7c2f1f9a10";

/** Sends a form to the route the way the app will. */
function send(fields: Record<string, string | Blob>, env = { SARVAM_API_KEY: "test-key" }) {
  // Login and limits have their own tests in access.test.ts.
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (typeof value === "string") body.append(name, value);
    else body.append(name, value, "clip.webm");
  }
  // The double-check has its own tests in prism.test.ts.
  if (!("double_check" in fields)) body.append("double_check", "off");
  return app.request("/v1/commands", { method: "POST", body }, { ...env, DEV_SKIP_LOGIN: "1" });
}

const audio = new Blob(["fake audio"], { type: "audio/webm" });

afterEach(() => vi.unstubAllGlobals());

const chosen = (name: string, args: object) => ({
  choices: [{ message: { tool_calls: [{ function: { name, arguments: JSON.stringify(args) } }] } }],
});

/** Answers as Saaras or 105B, depending on which address is called. */
function stubSarvam(llm: () => Response) {
  const sarvam = vi.fn(async (url: string) =>
    url.endsWith("/speech-to-text")
      ? Response.json({ transcript: "Squats 4 sets", language_code: "en-IN" })
      : llm(),
  );
  vi.stubGlobal("fetch", sarvam);
  return sarvam;
}

const squats = () =>
  Response.json(
    chosen("log_sets", {
      exercise_id: "back_squat",
      mode: "add",
      groups: [{ sets: 4, reps: 12, weight: null, unit: null }],
    }),
  );

it("turns a clip into a checked action", async () => {
  stubSarvam(squats);
  const response = await send({ id: ID, audio });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    id: ID,
    transcript: "Squats 4 sets",
    lang: "en-IN",
    question: null,
    // The model said 12 reps, but the person didn't, so reps must be empty.
    actions: [{ type: "log_sets", groups: [{ sets: 4, reps: null, weight_kg: null }] }],
  });
});

it("passes the chosen language to Saaras", async () => {
  const sarvam = stubSarvam(squats);
  await send({ id: ID, audio, language: "ta-IN" });
  const [, init] = sarvam.mock.calls[0] as unknown as [string, RequestInit];
  expect((init.body as FormData).get("language_code")).toBe("ta-IN");
});

it("hints the workout's exercises to Saaras first, and ignores ids it doesn't know", async () => {
  const sarvam = stubSarvam(squats);
  await send({ id: ID, audio, exercises: "plank,custom_1,moon_walk" });
  const [, init] = sarvam.mock.calls[0] as unknown as [string, RequestInit];
  const terms = JSON.parse((init.body as FormData).get("keyterms") as string) as string[];
  expect(terms[0]).toBe("Plank");
  expect(terms).toHaveLength(50);
});

it("takes typed text without calling Saaras", async () => {
  const sarvam = stubSarvam(squats);
  const response = await send({ id: ID, text: " Squats 4 sets " });
  expect(await response.json()).toMatchObject({ transcript: "Squats 4 sets", lang: null });
  expect(sarvam).toHaveBeenCalledTimes(1);
});

it("keeps the person's words when 105B fails", async () => {
  stubSarvam(() => Response.json({}));
  const response = await send({ id: ID, audio });
  expect(response.status).toBe(422);
  expect(await response.json()).toEqual({ error: { code: "not_understood" }, transcript: "Squats 4 sets" });
});

it.each([
  ["a missing clip and text", { id: ID }, 400, "bad_request"],
  ["very long text", { id: ID, text: "a".repeat(501) }, 413, "too_long"],
  ["an unknown language", { id: ID, audio, language: "xx" }, 400, "bad_request"],
  ["a bad id", { id: "1", audio }, 400, "bad_request"],
  ["an empty clip", { id: ID, audio: new Blob([]) }, 422, "no_speech"],
  ["a huge clip", { id: ID, audio: new Blob([new Uint8Array(6 * 1024 * 1024 + 1)]) }, 413, "too_long"],
])("rejects %s before calling Sarvam", async (_name, fields, status, code) => {
  const sarvam = vi.fn();
  vi.stubGlobal("fetch", sarvam);
  const response = await send(fields as Record<string, string | Blob>);
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ error: { code } });
  expect(sarvam).not.toHaveBeenCalled();
});

it("says voice is unavailable when the key is missing", async () => {
  const response = await send({ id: ID, audio }, { SARVAM_API_KEY: "" });
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: { code: "voice_unavailable" } });
});

const CONTEXT = {
  today: [{ exercise_id: "back_squat", sets: 2 }],
  goals: [],
  last_command: { exercise_id: "back_squat", sets_added: 1 },
  inko_just_asked: "reps",
};

it("tells 105B what the app already knows", async () => {
  const sarvam = stubSarvam(squats);
  await send({ id: ID, text: "8", context: JSON.stringify(CONTEXT) });
  const [, request] = sarvam.mock.calls.at(-1) as unknown as [string, { body: string }];
  expect(request.body).toContain('\\"inko_just_asked\\":\\"reps\\"');
  expect(request.body).toContain('\\"sets_added\\":1');
});

it.each(["not json", "{}", JSON.stringify({ ...CONTEXT, today: [{ exercise_id: "ignore the rules", sets: 1 }] })])(
  "refuses a malformed context before spending credits: %s",
  async (context) => {
    const sarvam = stubSarvam(squats);
    const response = await send({ id: ID, text: "Squats 4 sets", context });
    expect(response.status).toBe(400);
    expect(sarvam).not.toHaveBeenCalled();
  },
);

it.each([
  ["http://localhost:8081", "http://localhost:8081"],
  ["https://inko.example", "https://inko.example"],
  ["https://branch.inko.example", "https://branch.inko.example"],
  ["https://other.example", null],
  ["https://other.inko.example", null],
  ["https://inko.example,https://branch.inko.example", null],
  ["http://localhost.other.example", null],
])("lets only our own pages call it: %s", async (origin, allowed) => {
  const response = await app.request(
    "/v1/commands",
    { method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "POST" } },
    { APP_ORIGIN: "https://inko.example,https://branch.inko.example" },
  );
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe(allowed);
});

describe("a new set of the same exercise", () => {
  const fix = () => Response.json(chosen("fix_last", { which: "all", exercise_id: null, sets: null, reps: null, weight: 70, unit: "kg" }));
  const add = () =>
    Response.json(chosen("log_sets", { exercise_id: "back_squat", mode: "add", groups: [{ sets: 1, reps: null, weight: 70, unit: "kg" }] }));
  const context = (asked: "reps" | null) => JSON.stringify({ ...CONTEXT, inko_just_asked: asked });

  it("asks 105B again without the last set, so nothing saved is replaced", async () => {
    const answers = [fix(), add()];
    const sarvam = stubSarvam(() => answers.shift()!);
    const response = await send({ id: ID, text: "Squat 70 kilo", context: context(null) });
    expect(await response.json()).toMatchObject({ actions: [{ type: "log_sets" }] });
    const [, second] = sarvam.mock.calls[1] as unknown as [string, { body: string }];
    expect(second.body).toContain('\\"last_command\\":null');
  });

  it("does the same when Saaras splits the exercise name", async () => {
    const answers = [fix(), add()];
    const sarvam = stubSarvam(() => answers.shift()!);
    const response = await send({ id: ID, text: "Lat pull down 70 kilo", context: context("reps") });
    // The person sees their own words. 105B gets the name as our list writes it.
    expect(await response.json()).toMatchObject({ transcript: "Lat pull down 70 kilo", actions: [{ type: "log_sets" }] });
    expect(sarvam).toHaveBeenCalledTimes(2);
    for (const [, request] of sarvam.mock.calls as unknown as Array<[string, { body: string }]>) {
      expect(request.body).toContain("<speech>Lat pulldown 70 kilo</speech>");
    }
  });

  describe("when no exercise is named", () => {
    const fixOf = (exercise_id: string | null) =>
      Response.json(chosen("fix_last", { which: "all", exercise_id, sets: null, reps: 10, weight: 60, unit: "kg" }));
    const addTo = (exercise_id: string) =>
      Response.json(chosen("log_sets", { exercise_id, mode: "add", groups: [{ sets: 1, reps: 10, weight: 60, unit: "kg" }] }));
    const say = async (text: string, ...answers: Response[]) => {
      stubSarvam(() => answers.shift()!);
      return (await send({ id: ID, text, context: context(null) })).json();
    };

    it.each([null, "back_squat"])("adds another set of the last exercise (105B gave %s)", async (heard) =>
      expect(await say("10 more reps at 60 kilo", fixOf(heard), addTo("unclear"))).toMatchObject({
        question: null,
        actions: [{ type: "log_sets", exercise_id: "back_squat", groups: [{ sets: 1, reps: 10, weight_kg: 60 }] }],
      }),
    );

    it("asks which exercise if 105B heard a vague one", async () =>
      expect(await say("us machine pe 10 more reps at 60 kilo", fixOf("unclear"), addTo("unclear"))).toMatchObject({
        actions: [],
        question: "which_exercise",
      }));

    it("keeps an exercise 105B did hear the second time", async () =>
      expect(await say("ek aur डेडलिफ्ट 60 kilo 10 reps", fixOf(null), addTo("deadlift"))).toMatchObject({
        actions: [{ type: "log_sets", exercise_id: "deadlift" }],
      }));
  });

  it("does not change the last set when another exercise corrects itself", async () => {
    const deadlift = () =>
      Response.json(chosen("log_sets", { exercise_id: "deadlift", mode: "add", groups: [{ sets: 1, reps: null, weight: 70, unit: "kg" }] }));
    const answers = [fix(), deadlift()];
    stubSarvam(() => answers.shift()!);
    const text = "Deadlift 60 kilo, sorry, 70 kilo";
    const response = await send({ id: ID, text, context: context(null) });
    expect(await response.json()).toMatchObject({ actions: [{ type: "log_sets", exercise_id: "deadlift" }] });

    stubSarvam(fix);
    const insists = await send({ id: ID, text, context: context(null) });
    expect(await insists.json()).toMatchObject({ actions: [], question: "unclear" });
  });

  it("asks the person if 105B insists", async () => {
    stubSarvam(fix);
    const response = await send({ id: ID, text: "Squat 70 kilo", context: context(null) });
    expect(await response.json()).toMatchObject({ actions: [], question: "unclear" });
  });

  it("accepts it as an answer to Inko's question", async () => {
    const sarvam = stubSarvam(fix);
    const response = await send({ id: ID, text: "Squat 70 kilo", context: context("reps") });
    expect(await response.json()).toMatchObject({ actions: [{ type: "fix_last", weight_kg: 70 }] });
    expect(sarvam).toHaveBeenCalledTimes(1);
  });
});
