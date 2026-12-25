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

it("returns what the person said", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({ transcript: "Squats 4 sets", language_code: "en-IN" }),
  );
  const response = await send({ id: ID, audio });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ id: ID, transcript: "Squats 4 sets", lang: "en-IN" });
});

it.each([
  ["a missing clip", { id: ID }, 400, "bad_request"],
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
