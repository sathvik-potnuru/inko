/** Photos, spoken meals and routines, and freer questions. Sarvam is replaced, so this checks our side only. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import app from "../src/index";
import { takeOne, takeShared, type DailyLimits, type VoiceUse } from "../src/limits";
import { soundsLikeQuestion } from "../src/sarvam/freeQuestion";

vi.mock("../src/auth", () => ({ checkToken: async (header?: string) => (header === "Bearer asha" ? "asha" : null) }));

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const DEV = { DEV_SKIP_LOGIN: "1" };

const tool = (answer: unknown, name = "answer") => ({ choices: [{ message: { tool_calls: [{ function: { name, arguments: typeof answer === "string" ? answer : JSON.stringify(answer) } }] } }] });
/** Gives these answers in order, and keeps what was sent. */
function stub(...answers: unknown[]) {
  const sent: any[] = [];
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    sent.push(typeof init.body === "string" ? JSON.parse(init.body) : init.body);
    const next = answers.shift();
    return next instanceof Response ? next : Response.json(next);
  });
  return sent;
}
async function send(path: string, fields: Record<string, string | Uint8Array<ArrayBuffer>>, env: object = DEV, login?: string) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, typeof v === "string" ? v : new Blob([v]));
  const reply = await app.request(path, { method: "POST", body: form, headers: login ? { Authorization: login } : {} }, { SARVAM_API_KEY: "test-key", ...env });
  return { status: reply.status, body: (await reply.json()) as any };
}

beforeEach(() => {
  for (const kind of ["error", "warn", "log"] as const) vi.spyOn(console, kind).mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const DAL = { name: "Dal", amount: "1 bowl", kcal_low: 150, kcal_high: 220.4, protein_g: 9.6 };

it("estimates a meal from a photo", async () => {
  const sent = stub(tool({ items: [DAL, { ...DAL, name: "Roti", kcal_low: 240, kcal_high: 200 }, { name: "", kcal_low: 1, kcal_high: 2, protein_g: 0 }, { name: "Air", kcal_low: -5, kcal_high: null, protein_g: 0 }] }));
  const { status, body } = await send("/v1/photos", { about: "meal", file: JPEG });
  expect(status).toBe(200);
  expect(body.items).toEqual([
    { name: "Dal", amount: "1 bowl", kcal_low: 150, kcal_high: 220, protein_g: 10 },
    { name: "Roti", amount: "1 bowl", kcal_low: 200, kcal_high: 240, protein_g: 10 },
  ]);
  expect(sent[0].model).toBe("gemma4");
  expect(sent[0].messages[1].content[1].image_url.url).toBe(`data:image/jpeg;base64,${Buffer.from(JPEG).toString("base64")}`);
  // gemma4 has no "none", and thinks only when this is set.
  expect(sent[0]).not.toHaveProperty("reasoning_effort");
});

it("reads a body report, in our units, and leaves out what can't be right", async () => {
  const empty = { weight: null, weight_unit: null, waist: null, waist_unit: null, body_fat_percent: null, muscle_percent: null, muscle_mass: null };
  stub(
    tool({ ...empty, weight: 150, weight_unit: "lb", waist: 32, waist_unit: "in", body_fat_percent: 18.44, muscle_mass: 66 }),
    tool({ ...empty, weight: 70, weight_unit: "kg", body_fat_percent: 95, muscle_mass: 80 }),
    tool(empty),
  );
  const read = () => send("/v1/photos", { about: "report", file: JPEG });
  expect((await read()).body).toEqual({ weight_kg: 68, waist_cm: 81.3, fat_percent: 18.4, muscle_percent: 44 });
  expect((await read()).body).toEqual({ weight_kg: 70, waist_cm: null, fat_percent: null, muscle_percent: null });
  expect(await read()).toEqual({ status: 422, body: { error: { code: "not_found" } } });
});

it("names a machine, only with exercises we have", async () => {
  stub(
    tool({ is_gym_equipment: true, name: "Lat pulldown machine", sure: true, exercise_ids: ["lat_pulldown", "made_up", "lat_pulldown"] }),
    tool({ is_gym_equipment: false, name: "Sofa", sure: true, exercise_ids: [] }),
  );
  const read = () => send("/v1/photos", { about: "machine", file: JPEG });
  expect((await read()).body).toEqual({ name: "Lat pulldown machine", sure: true, exercise_ids: ["lat_pulldown"] });
  expect((await read()).body).toEqual({ error: { code: "not_found" } });
});

it.each<[string, Record<string, string | Uint8Array<ArrayBuffer>>, number, string]>([
  ["a PDF", { about: "meal", file: new TextEncoder().encode("%PDF-1.7") }, 415, "bad_file"],
  ["an empty file", { about: "meal", file: new Uint8Array() }, 415, "bad_file"],
  ["a huge photo", { about: "meal", file: new Uint8Array(5 * 1024 * 1024 + 1) }, 413, "too_long"],
  ["an unknown kind", { about: "face", file: JPEG }, 400, "bad_request"],
  ["no photo", { about: "meal" }, 400, "bad_request"],
])("refuses %s before it costs anything", async (_, fields, status, code) => {
  const sent = stub();
  expect(await send("/v1/photos", fields)).toEqual({ status, body: { error: { code } } });
  expect(sent).toHaveLength(0);
});

it.each([
  ["no fields", { choices: [{ message: {} }] }, 422, "not_understood"],
  ["cut off", tool('{"items": [{'), 422, "not_understood"],
  ["no credits", new Response("", { status: 402 }), 503, "voice_unavailable"],
])("says so when the answer has %s", async (_, answer, status, code) => {
  stub(answer);
  expect(await send("/v1/photos", { about: "meal", file: JPEG })).toEqual({ status, body: { error: { code } } });
});

it("has its own daily limit for photos, and a login", async () => {
  stub(tool({ items: [DAL] }), tool({ items: [DAL] }));
  const counts = new Map<string, number>();
  const store = { get: (k: string) => counts.get(k) ?? 0, set: (k: string, n: number) => void counts.set(k, n) };
  const DAILY_USE = {
    getByName: () => ({
      take: async (use: VoiceUse, id: string, limits: DailyLimits, cost: number) => takeOne(store, use, id, limits, cost),
      takeMonth: async (use: VoiceUse, limit: number) => takeShared({ get: () => 0, set: () => {} }, use, limit),
    }),
  };
  const env = { DAILY_USE, TOTAL_DAILY_CREDITS: "300", USER_PHOTO_LIMIT: "1", TOTAL_PHOTO_LIMIT: "5", MONTHLY_PHOTO_LIMIT: "9", USER_DAILY_LIMIT: "1", TOTAL_DAILY_LIMIT: "5", MONTHLY_LIMIT: "9" };
  const photo = (login?: string, e: object = env) => send("/v1/photos", { about: "meal", file: JPEG }, e, login);
  expect((await photo()).status).toBe(401);
  expect((await photo("Bearer asha")).status).toBe(200);
  expect((await photo("Bearer asha")).body).toEqual({ error: { code: "daily_limit" } });
  // A spoken meal counts as a command, so it still works, once.
  expect((await send("/v1/meals", { text: "dal" }, env, "Bearer asha")).status).toBe(200);
  expect((await send("/v1/meals", { text: "dal" }, env, "Bearer asha")).status).toBe(429);
  // A missing setting refuses, so a mistake can't cost credits.
  expect((await photo("Bearer asha", { ...env, USER_PHOTO_LIMIT: undefined })).status).toBe(429);
});

it("estimates a meal someone said", async () => {
  const sent = stub({ transcript: "दो रोटी और दाल", language_code: "hi-IN" }, tool({ items: [DAL] }));
  const { body } = await send("/v1/meals", { audio: JPEG });
  expect(body).toEqual({ items: [{ ...DAL, kcal_high: 220, protein_g: 10 }], heard: "दो रोटी और दाल" });
  expect(sent[1].messages[1].content).toBe("<said>दो रोटी और दाल</said>");
  expect((await send("/v1/meals", {})).status).toBe(400);
});

it("turns words into a routine, and drops numbers nobody said", async () => {
  const line = { said: "bench", exercise_id: "flat_barbell_bench", sets: 4, reps: 8, weight: 60, unit: null };
  stub(
    tool({
      name: "Push 2",
      exercises: [line, { ...line, said: "Dips", exercise_id: "back_squat", sets: 3, reps: 12, weight: null }, { ...line, said: "that machine", exercise_id: "zercher", sets: null, reps: null, weight: null }],
    }),
  );
  const { body } = await send("/v1/routines", { text: "Push 2 with bench 4 sets of 8 at 60, dips and that machine", unit: "lb" });
  expect(body.name).toBe("Push 2");
  expect(body.lines[0]).toEqual({ said: "bench", exercise_id: "flat_barbell_bench", sets: 4, reps: 8, weight_kg: 27.22 });
  expect(body.lines[1]).toMatchObject({ sets: null, reps: null });
  // Our own list wins over the model's pick, and an unknown one stays open.
  expect(body.lines[1].exercise_id).not.toBe("back_squat");
  expect(body.lines[2].exercise_id).toBeNull();
});

it("shows what it heard when there's no routine in it", async () => {
  stub(tool({ name: null, exercises: [] }));
  expect(await send("/v1/routines", { text: "hello" })).toEqual({ status: 422, body: { error: { code: "not_found" }, heard: "hello" } });
});

const command = (text: string) => send("/v1/commands", { id: "7b0c4a52-7d0e-4c7f-9d0a-0d5a3f6f7a10", text, double_check: "off" });
const offTopic = tool({ reason: "off_topic" }, "ask_user");

it("asks once more about a question our rules don't know", async () => {
  const sent = stub(offTopic, tool({ about: "last_time", exercise: "back_squat", muscle: null, period: "any" }));
  const { body } = await command("ಸ್ಕ್ವಾಟ್ ಯಾವಾಗ ಮಾಡಿದೆ?");
  expect(sent).toHaveLength(2);
  expect(body).toMatchObject({ actions: [], question: null, control: { type: "ask", about: "last", exercise: "back_squat", muscle: null, period: "any" } });
});

it.each([
  ["How are you doing?", "any", "week"],
  ["कैसा चल रहा है", "week", "week"],
  ["ఈరోజు ఎలా జరుగుతోంది", "today", "today"],
])("gives the person's own week for \"%s\"", async (said, period, shown) => {
  const sent = stub(offTopic, tool({ about: "how_its_going", exercise: "none", muscle: null, period }));
  const { body } = await command(said);
  expect(sent).toHaveLength(2);
  // An action, not a control, so an older app understands it too.
  expect(body).toMatchObject({ actions: [{ type: "get_summary", period: shown }], question: null });
  expect(body.control).toBeUndefined();
});

it.each([
  ["something else", { about: "something_else", exercise: "none", muscle: null, period: "any" }],
  ["a time we can't look up", { about: "last_time", exercise: "back_squat", muscle: null, period: "other" }],
  ["how last month went", { about: "how_its_going", exercise: "none", muscle: null, period: "last_month" }],
  ["the best of nothing", { about: "best", exercise: "none", muscle: "legs", period: "any" }],
])("keeps the first answer for %s", async (_, answer) => {
  stub(offTopic, tool(answer));
  const { body } = await command("what should I eat?");
  expect(body.question).toBe("off_topic");
  expect(body.control).toBeUndefined();
});

it("doesn't ask twice about ordinary talk", async () => {
  const sent = stub(offTopic);
  await command("the music is loud");
  expect(sent).toHaveLength(1);
  expect(soundsLikeQuestion("बेंच कब किया था")).toBe(true);
  // "How's it going", without a question mark, in each language.
  for (const said of ["how's it going", "कैसा चल रहा है", "ఎలా జరుగుతోంది", "எப்படி போகுது", "ಹೇಗೆ ನಡೀತಿದೆ", "എങ്ങനെ പോകുന്നു", "कसं चाललंय", "কেমন চলছে", "કેવું ચાલે છે", "ਕਿਵੇਂ ਚੱਲ ਰਿਹਾ ਹੈ", "କେମିତି ଚାଲିଛି"])
    expect(soundsLikeQuestion(said), said).toBe(true);
  expect(soundsLikeQuestion("bench 60 kilo 8 reps")).toBe(false);
});
