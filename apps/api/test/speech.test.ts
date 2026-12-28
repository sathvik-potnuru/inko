import { MAX_SPEECH_LENGTH } from "@inko/shared";
import { afterEach, expect, it, vi } from "vitest";
import app from "../src/index";

const send = (body: unknown, env = { SARVAM_API_KEY: "test-key" }) =>
  app.request(
    "/v1/speech",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) },
    // Login and limits have their own tests in access.test.ts.
    { ...env, DEV_SKIP_LOGIN: "1" },
  );

/** A stand-in for Sarvam that always gives the same answer. */
function stubSarvam(answer: () => Response) {
  const sarvam = vi.fn(async (_url: string, _init: RequestInit) => answer());
  vi.stubGlobal("fetch", sarvam);
  return sarvam;
}

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["en", "male", "en-IN", "shubh_hi_customer"],
  ["en", "female", "en-IN", "aparna_hi_customer"],
  ["hi", "male", "hi-IN", "shubh_hi_customer"],
  ["hi", "female", "hi-IN", "aparna_hi_customer"],
  ["te", "male", "te-IN", "charan_te_companion"],
  ["te", "female", "te-IN", "sravani_te_companion"],
  ["ta", "male", "ta-IN", "arun_ta_customer"],
  ["pa", "female", "pa-IN", "aparna_hi_customer"],
  // The app says "or", but Sarvam says "od".
  ["or", "female", "od-IN", "subhashree_or_customer"],
])("reads a reply aloud in %s with a %s voice", async (lang, voice, language_code, speaker) => {
  const sarvam = stubSarvam(() => new Response("mp3 bytes"));
  const response = await send({ text: " Bench, 60 kilos, 8 reps. ", lang, voice });
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("audio/mpeg");
  expect(await response.text()).toBe("mp3 bytes");

  const [url, init] = sarvam.mock.calls[0]!;
  expect(url).toBe("https://api.sarvam.ai/text-to-speech/stream");
  expect(JSON.parse(init.body as string)).toMatchObject({
    text: "Bench, 60 kilos, 8 reps.",
    model: "bulbul:v4-flash",
    output_audio_codec: "mp3",
    language_code,
    speaker,
  });
});

it.each([
  ["no text", { lang: "en", voice: "male" }],
  ["empty text", { text: "  ", lang: "en", voice: "male" }],
  ["very long text", { text: "a".repeat(MAX_SPEECH_LENGTH + 1), lang: "en", voice: "male" }],
  ["a language Inko doesn't answer in", { text: "Hello", lang: "ur", voice: "male" }],
  ["an unknown voice", { text: "Hello", lang: "en", voice: "shubh_hi_customer" }],
  ["something that isn't JSON", "hello"],
])("refuses %s before spending credits", async (_name, body) => {
  const sarvam = stubSarvam(() => new Response("mp3 bytes"));
  const response = await send(body);
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: { code: "bad_request" } });
  expect(sarvam).not.toHaveBeenCalled();
});

it("says so when Sarvam can't speak", async () => {
  stubSarvam(() => Response.json({}, { status: 402 }));
  const response = await send({ text: "Hello", lang: "en", voice: "male" });
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: { code: "voice_unavailable" } });
});

it("lets the web app ask before it sends JSON", async () => {
  const response = await app.request("/v1/speech", {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:8081",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  }, {});
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:8081");
  expect(response.headers.get("Access-Control-Allow-Headers")).toMatch(/content-type/i);
});

it("uses the male voice for an older app that doesn't send one", async () => {
  const sarvam = stubSarvam(() => new Response("mp3 bytes"));
  expect((await send({ text: "Hello", lang: "en" })).status).toBe(200);
  expect(JSON.parse(sarvam.mock.calls[0]![1].body as string).speaker).toBe("shubh_hi_customer");
});
