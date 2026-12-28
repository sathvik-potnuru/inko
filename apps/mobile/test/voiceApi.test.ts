import { beforeEach, expect, it, vi } from "vitest";

const { ensureLogin, renewToken, SignedOut } = vi.hoisted(() => ({
  ensureLogin: vi.fn(),
  renewToken: vi.fn(),
  SignedOut: class SignedOut extends Error {},
}));
vi.mock("../src/lib/supabase", () => ({ ensureLogin, renewToken, SignedOut }));
vi.mock("../src/lib/readClip", () => ({ readClip: async () => new Blob(["clip"]) }));
vi.mock("../src/lib/id", () => ({ newId: () => "id" }));
vi.mock("react-native", () => ({ Platform: { OS: "web" } }));
vi.mock("expo-constants", () => ({ default: {} }));
process.env.EXPO_PUBLIC_API_URL = "https://api.example/";
const { fetchSpeech, sendClip, sendMeal, sendPhoto, sendPlan, sendRoutine } = await import("../src/lib/voiceApi");

const CONTEXT = { today: [], goals: [], last_command: null, inko_just_asked: null, open_exercise: null, unit: "kg" as const };
const server = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const tokens = () => server.mock.calls.map(([, init]) => (init.headers as Record<string, string>).Authorization);
const refuse = (code: string, status: number) => Response.json({ error: { code } }, { status });

beforeEach(() => {
  vi.stubGlobal("fetch", server);
  server.mockReset();
  ensureLogin.mockReset().mockResolvedValue({ userId: "asha", token: "old" });
  renewToken.mockReset().mockResolvedValue("new");
});

it("sends the token with clips and spoken replies", async () => {
  server.mockImplementation(async () => Response.json({ id: "id", actions: [] }));
  expect(await sendClip("clip", CONTEXT, true)).toMatchObject({ ok: true });
  expect(await fetchSpeech({ text: "Set 1.", lang: "en", voice: "male" }, new AbortController().signal)).not.toBeNull();
  expect(server.mock.calls.map(([url]) => url)).toEqual(["https://api.example/v1/commands", "https://api.example/v1/speech"]);
  expect(tokens()).toEqual(["Bearer old", "Bearer old"]);
});

it.each([[true, "on"], [false, "off"]])("tells the server if the person wants sets double-checked: %s", async (doubleCheck, sent) => {
  server.mockImplementation(async () => Response.json({ id: "id", actions: [] }));
  await sendClip("clip", CONTEXT, doubleCheck);
  expect((server.mock.calls[0]![1].body as FormData).get("double_check")).toBe(sent);
});

it("tells the server which exercises are in the workout", async () => {
  server.mockImplementation(async () => Response.json({ id: "id", actions: [] }));
  await sendClip("clip", CONTEXT, true, ["plank", "deadlift"]);
  expect((server.mock.calls[0]![1].body as FormData).get("exercises")).toBe("plank,deadlift");
});

it("renews a refused token and sends the same clip again", async () => {
  server.mockResolvedValueOnce(refuse("login_required", 401)).mockResolvedValueOnce(Response.json({ id: "id", actions: [] }));
  expect(await sendClip("clip", CONTEXT, true)).toMatchObject({ ok: true });
  expect(tokens()).toEqual(["Bearer old", "Bearer new"]);
  expect(server.mock.calls[1]![1].body).toBe(server.mock.calls[0]![1].body);
});

it("tries only once more", async () => {
  server.mockImplementation(async () => refuse("login_required", 401));
  expect(await sendClip("clip", CONTEXT, true)).toEqual({ ok: false, code: "login_required", transcript: undefined });
  expect(server).toHaveBeenCalledTimes(2);
});

it("passes on the daily limit without trying again", async () => {
  server.mockResolvedValue(refuse("daily_limit", 429));
  expect(await sendClip("clip", CONTEXT, true)).toMatchObject({ code: "daily_limit" });
  expect(server).toHaveBeenCalledOnce();
});

it("tells apart no internet and having to sign in again", async () => {
  ensureLogin.mockRejectedValueOnce(new Error("offline")).mockRejectedValueOnce(new SignedOut());
  expect(await sendClip("clip", CONTEXT, true)).toMatchObject({ code: "offline" });
  expect(await sendClip("clip", CONTEXT, true)).toMatchObject({ code: "login_required" });
  expect(server).not.toHaveBeenCalled();
});

it("stops waiting for the login after the time limit", async () => {
  vi.useFakeTimers();
  ensureLogin.mockReturnValue(new Promise(() => {}));
  const reply = sendClip("clip", CONTEXT, true);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(await reply).toMatchObject({ code: "offline" });
  vi.useRealTimers();
});

it("sends a plan's file, and passes on why it couldn't be read", async () => {
  const never = new AbortController().signal;
  server.mockResolvedValueOnce(Response.json({ title: "", days: [] })).mockResolvedValueOnce(refuse("no_plan", 422));
  expect(await sendPlan(new Blob(["plan"]), "pdf", never)).toMatchObject({ ok: true });
  expect(server.mock.calls[0]![0]).toBe("https://api.example/v1/plans");
  expect(((server.mock.calls[0]![1].body as FormData).get("file") as File).name).toBe("plan.pdf");
  expect(await sendPlan(new Blob(["plan"]), "jpg", never)).toEqual({ ok: false, code: "no_plan" });
});

it("sends photos, meals and routines, and passes on what was heard", async () => {
  const cancel = new AbortController().signal;
  server.mockResolvedValueOnce(Response.json({ items: [] })).mockResolvedValueOnce(Response.json({ items: [] })).mockResolvedValueOnce(Response.json({ error: { code: "not_found" }, heard: "hello" }, { status: 422 }));
  expect(await sendPhoto("meal", "photo", cancel)).toEqual({ ok: true, result: { items: [] } });
  await sendMeal({ clip: "clip" }, cancel);
  expect(await sendRoutine({ text: "hello" }, "lb", cancel)).toEqual({ ok: false, code: "not_found", heard: "hello" });
  expect(server.mock.calls.map(([url]) => url.split("/v1/")[1])).toEqual(["photos", "meals", "routines"]);
  const [photo, meal, routine] = server.mock.calls.map(([, init]) => init.body as FormData);
  expect([photo!.get("about"), meal!.has("audio"), routine!.get("text"), routine!.get("unit")]).toEqual(["meal", true, "hello", "lb"]);
});
