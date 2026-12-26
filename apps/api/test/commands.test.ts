import { afterEach, expect, it, vi } from "vitest";
import app from "../src/index";

const ID = "5f0c0f0e-6f0a-4c1e-9d55-0b7c2f1f9a10";

/** Sends a form to the route the way the app will. */
function send(fields: Record<string, string | Blob>, env = { SARVAM_API_KEY: "test-key" }) {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (typeof value === "string") body.append(name, value);
    else body.append(name, value, "clip.webm");
  }
  return app.request("/v1/commands", { method: "POST", body }, env);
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
