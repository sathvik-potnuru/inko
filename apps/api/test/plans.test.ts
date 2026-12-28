/** Reading a workout plan. Sarvam is replaced, so this checks our side only. */
import { EXERCISES, MAX_PLAN_PAGES } from "@inko/shared";
import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import app from "../src/index";
import { takeOne, takeShared, type DailyLimits, type VoiceUse } from "../src/limits";

// Real tokens are tested in access.test.ts.
vi.mock("../src/auth", () => ({ checkToken: async (header?: string) => (header === "Bearer asha" ? "asha" : null) }));

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const pdf = async (pages: number) => {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage();
  return new Uint8Array(await doc.save());
};

const word = (breaks: number) =>
  zipSync({ "word/document.xml": strToU8(`<w:document><w:body><w:p><w:t>Bench 4 x 8</w:t></w:p>${'<w:br w:type="page"/>'.repeat(breaks)}</w:body></w:document>`) }) as Uint8Array<ArrayBuffer>;

const DAY = {
  label: "Push",
  weekday: "Monday",
  week: null,
  exercises: [{ written: "Bench 4 x 8-12 @ 60kg", exercise_id: "flat_barbell_bench", sets: 4, reps: 8, weight: 60, weight_unit: "kg", seconds: null }],
};

interface Fake {
  result?: unknown;
  statuses?: object[];
  submit?: () => Response;
}
function stubSarvam({ result = { title: "PPL", days: [DAY] }, statuses = [{ status: "running" }, { status: "completed" }], submit }: Fake = {}) {
  const left = [...statuses];
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (url.endsWith("/job/extract")) return submit?.() ?? Response.json({ job_id: "job/1", status: "pending" }, { status: 201 });
    if (url.endsWith("/status")) return Response.json(left.length > 1 ? left.shift() : left[0]);
    return Response.json({ result, annotations: {} });
  });
  return calls;
}

async function send(bytes: Uint8Array<ArrayBuffer> | null, env: object = { DEV_SKIP_LOGIN: "1" }, login?: string) {
  const form = new FormData();
  if (bytes) form.append("file", new Blob([bytes]), "Asha's plan.pdf");
  const reply = app.request("/v1/plans", { method: "POST", body: form, headers: login ? { Authorization: login } : {} }, { SARVAM_API_KEY: "test-key", ...env });
  await vi.advanceTimersByTimeAsync(0);
  let done = false;
  void Promise.resolve(reply).finally(() => (done = true));
  for (let i = 0; i < 60 && !done; i++) {
    await vi.advanceTimersByTimeAsync(2500);
    await new Promise((resolve) => setImmediate(resolve));
  }
  const response = await reply;
  return { status: response.status, body: (await response.json()) as any };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("reads a photo of a plan", async () => {
  const calls = stubSarvam();
  const { status, body } = await send(JPEG);
  expect(status).toBe(200);
  expect(body).toEqual({
    title: "PPL",
    days: [{ label: "Push", week: null, weekday: 0, lines: [{ written: "Bench 4 x 8-12 @ 60kg", exercise_id: "flat_barbell_bench", sets: 4, reps: 8, weight_kg: 60, seconds: null }] }],
  });
  const [submit, first] = calls;
  expect(submit!.url).toBe("https://api.sarvam.ai/doc-ai/v1/job/extract");
  expect(submit!.init.headers).toMatchObject({ "api-subscription-key": "test-key", "Idempotency-Key": expect.any(String) });
  const form = submit!.init.body as FormData;
  expect((form.get("file") as File).type).toBe("image/jpeg");
  // The person's own file name isn't passed on.
  expect((form.get("file") as File).name).toBe("plan.jpeg");
  expect(first!.url).toBe("https://api.sarvam.ai/doc-ai/v1/job/job%2F1/status");
});

it("tells Sarvam every exercise, within its limit", async () => {
  const calls = stubSarvam();
  await send(JPEG);
  const instructions = (calls[0]!.init.body as FormData).get("instructions") as string;
  expect(instructions.length).toBeLessThan(8000);
  expect(instructions).toContain(`${EXERCISES.at(-1)!.id}: ${EXERCISES.at(-1)!.name}`);
});

it("reads a short PDF, and refuses a long one before it costs anything", async () => {
  const calls = stubSarvam();
  expect((await send(await pdf(MAX_PLAN_PAGES))).status).toBe(200);
  const before = calls.length;
  expect(await send(await pdf(MAX_PLAN_PAGES + 1))).toEqual({ status: 413, body: { error: { code: "too_long" } } });
  expect(calls).toHaveLength(before);
});

it("reads a Word file, and refuses a long one before it costs anything", async () => {
  const calls = stubSarvam();
  expect((await send(word(2))).status).toBe(200);
  const file = (calls[0]!.init.body as FormData).get("file") as File;
  expect([file.name, file.type]).toEqual(["plan.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);
  const before = calls.length;
  expect(await send(word(MAX_PLAN_PAGES))).toEqual({ status: 413, body: { error: { code: "too_long" } } });
  expect(calls).toHaveLength(before);
});

it.each([
  ["a ZIP that isn't a Word file", zipSync({ "a.txt": strToU8("hi") }) as Uint8Array<ArrayBuffer>, 415, "bad_file"],
  ["something else", new TextEncoder().encode("<html>"), 415, "bad_file"],
  ["a broken PDF", new TextEncoder().encode("%PDF-1.7 broken"), 415, "bad_file"],
  ["an empty file", new Uint8Array(), 415, "bad_file"],
  ["no file", null, 400, "bad_request"],
  ["a file that is too big", new Uint8Array(10 * 1024 * 1024 + 1), 413, "too_long"],
])("refuses %s", async (_, bytes, status, code) => {
  const calls = stubSarvam();
  expect(await send(bytes)).toEqual({ status, body: { error: { code } } });
  expect(calls).toHaveLength(0);
});

it("leaves empty what it isn't sure of", async () => {
  const line = { written: "x", exercise_id: "flat_barbell_bench", sets: 3, reps: 10, weight: null, weight_unit: null, seconds: null };
  stubSarvam({
    result: {
      title: null,
      days: [
        { label: null, weekday: "someday", week: 0, exercises: [
          { ...line, written: "Mystery machine", exercise_id: "unclear" },
          { ...line, exercise_id: "made_up_id", reps: 9000, sets: "4" },
          { ...line, weight: 100, weight_unit: "lb" },
          { ...line, written: "Deadlift 5x5", exercise_id: "back_squat" },
          { written: "", exercise_id: null },
          "nonsense",
        ] },
        { label: "Rest", exercises: [] },
      ],
    },
  });
  const { body } = await send(JPEG);
  expect(body.days).toHaveLength(1);
  expect(body.days[0]).toMatchObject({ label: "", week: null, weekday: null });
  expect(body.days[0].lines).toEqual([
    { written: "Mystery machine", exercise_id: null, sets: 3, reps: 10, weight_kg: null, seconds: null },
    { written: "x", exercise_id: null, sets: 4, reps: null, weight_kg: null, seconds: null },
    { written: "x", exercise_id: "flat_barbell_bench", sets: 3, reps: 10, weight_kg: 45.36, seconds: null },
    // Our own list knows this name, so it corrects the model.
    { written: "Deadlift 5x5", exercise_id: EXERCISES.find((e) => e.name === "Deadlift" || e.aliases.includes("deadlift"))!.id, sets: 3, reps: 10, weight_kg: null, seconds: null },
  ]);
});

it.each<[string, Fake, number, string]>([
  ["has no exercises", { result: { title: "Menu", days: [] } }, 422, "no_plan"],
  ["can't be read", { statuses: [{ status: "failed", error: { code: "DOCUMENT_UNREADABLE" } }] }, 415, "bad_file"],
  ["fails on Sarvam's side", { statuses: [{ status: "failed", error: { code: "PROCESSING_TIMEOUT" } }] }, 503, "sarvam_busy"],
  ["never finishes", { statuses: [{ status: "running" }] }, 503, "sarvam_busy"],
  ["is sent with a bad key", { submit: () => new Response("", { status: 401 }) }, 503, "voice_unavailable"],
])("says so when the file %s", async (_, fake, status, code) => {
  stubSarvam(fake);
  expect(await send(JPEG)).toEqual({ status, body: { error: { code } } });
});

it("needs a login", async () => {
  const calls = stubSarvam();
  expect((await send(JPEG, {})).status).toBe(401);
  expect(calls).toHaveLength(0);
});

it("has its own daily limit, which a wrong file doesn't use up", async () => {
  const calls = stubSarvam();
  const counts = new Map<string, number>();
  const take = async (use: VoiceUse, userId: string, limits: DailyLimits, cost: number) =>
    takeOne({ get: (k) => counts.get(k) ?? 0, set: (k, n) => void counts.set(k, n) }, use, userId, limits, cost);
  const month = new Map<string, number>();
  const takeMonth = async (use: VoiceUse, limit: number) =>
    takeShared({ get: (k) => month.get(k) ?? 0, set: (k, n) => void month.set(k, n) }, use, limit);
  const env = { DAILY_USE: { getByName: () => ({ take, takeMonth }) }, MONTHLY_PLAN_LIMIT: "2", TOTAL_DAILY_CREDITS: "300", USER_PLAN_LIMIT: "1", TOTAL_PLAN_LIMIT: "5", USER_DAILY_LIMIT: "0" };
  expect((await send(new TextEncoder().encode("<html>"), env, "Bearer asha")).status).toBe(415);
  expect((await send(JPEG, env, "Bearer asha")).status).toBe(200);
  const before = calls.length;
  expect(await send(JPEG, env, "Bearer asha")).toEqual({ status: 429, body: { error: { code: "daily_limit" } } });
  expect(calls).toHaveLength(before);
  // The month's limit holds even when the person has uploads left today.
  vi.spyOn(console, "warn").mockImplementation(() => {});
  expect((await send(JPEG, { ...env, MONTHLY_PLAN_LIMIT: "1", USER_PLAN_LIMIT: "3" }, "Bearer asha")).status).toBe(429);
  // Without the setting, nobody can use it.
  expect((await send(JPEG, { ...env, USER_PLAN_LIMIT: undefined }, "Bearer asha")).status).toBe(429);
});
