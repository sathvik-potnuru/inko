import { EXERCISES } from "@inko/shared";
import { describe, expect, it, vi } from "vitest";
import { buildKeyterms, cleanAudioType, transcribe } from "../src/sarvam/saaras";

const clip = new Blob(["fake audio"], { type: "audio/webm;codecs=opus" });
const heard = { request_id: "r1", transcript: " Bench 60 kilo, 8 reps ho gaye ", language_code: "hi-IN" };

/** A stand-in for Sarvam that gives the listed answers in order. */
function fakeSarvam(...answers: Array<[status: number, body: unknown]>) {
  return vi.fn<typeof fetch>(async () => {
    const [status, body] = answers.shift()!;
    return new Response(JSON.stringify(body), { status });
  });
}

const run = (fetchFn: typeof fetch) => transcribe(clip, { apiKey: "test-key", fetchFn });

describe("transcribe", () => {
  it("sends the clip the way Sarvam's docs describe", async () => {
    const sarvam = fakeSarvam([200, heard]);
    expect(await run(sarvam)).toEqual({ text: "Bench 60 kilo, 8 reps ho gaye", lang: "hi-IN" });

    const [url, init] = sarvam.mock.calls[0]!;
    const form = init!.body as FormData;
    expect(url).toBe("https://api.sarvam.ai/speech-to-text");
    expect(init!.headers).toEqual({ "api-subscription-key": "test-key" });
    expect(form.get("model")).toBe("saaras:v4");
    expect(form.get("mode")).toBe("codemix");
    expect(form.get("language_code")).toBe("unknown");
    expect(JSON.parse(form.get("keyterms") as string)).toContain("Lat pulldown");
    expect((form.get("file") as File).type).toBe("audio/webm");
  });

  it("tries once more when Sarvam is busy", async () => {
    const sarvam = fakeSarvam([503, {}], [200, heard]);
    expect((await run(sarvam)).text).toContain("Bench");
    expect(sarvam).toHaveBeenCalledTimes(2);
  });

  it("gives up after the second busy answer", async () => {
    const sarvam = fakeSarvam([429, {}], [429, {}]);
    await expect(run(sarvam)).rejects.toMatchObject({ code: "sarvam_busy", status: 429 });
    expect(sarvam).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["no credits", 402, {}, "voice_unavailable"],
    ["a bad key", 403, {}, "voice_unavailable"],
    ["a long clip", 400, { error: { message: "Audio duration exceeds the maximum limit of 30 seconds" } }, "too_long"],
    ["an unreadable clip", 400, { error: { message: "Failed to read the file" } }, "bad_request"],
    // Copied from a real Sarvam answer to a silent clip: no language_code at all.
    ["silence", 200, { request_id: "r1", transcript: "" }, "no_speech"],
    ["an unexpected answer", 200, { hello: 1 }, "sarvam_busy"],
  ])("reports %s without retrying", async (_name, status, body, code) => {
    const sarvam = fakeSarvam([status, body]);
    await expect(run(sarvam)).rejects.toMatchObject({ code });
    expect(sarvam).toHaveBeenCalledTimes(1);
  });

  it("reports a lost connection", async () => {
    const offline = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));
    await expect(run(offline)).rejects.toMatchObject({ code: "sarvam_busy" });
  });
});

describe("buildKeyterms", () => {
  it('fills Sarvam\'s 50 places with names from our list, and "Bench"', () => {
    const names = new Set(EXERCISES.map((e) => e.name));
    expect(buildKeyterms()).toHaveLength(50);
    // "Bench" is said alone. Without it, Saaras heard "बेंच" as "Decline" or "दे".
    expect(buildKeyterms().filter((term) => !names.has(term))).toEqual(["Bench"]);
    expect(buildKeyterms()).toContain("Decline dumbbell press");
  });

  it("puts the workout's exercises first and stays within Sarvam's limits", () => {
    const workout = Array.from({ length: 20 }, (_, i) => `My lift ${i}`);
    const terms = buildKeyterms(["x".repeat(65), ...workout, "Deadlift"]);
    expect(terms[0]).toBe("My lift 0");
    expect(terms).toHaveLength(50);
    expect(terms.filter((t) => t === "Deadlift")).toHaveLength(1);
  });
});

it("cleans recorder audio labels", () => {
  expect(cleanAudioType("audio/webm;codecs=opus")).toBe("audio/webm");
  expect(cleanAudioType("audio/m4a")).toBe("audio/mp4");
});

it("gives every exercise a unique id", () => {
  expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
});

it("gives every name and other name to only one exercise", () => {
  const letters = EXERCISES.flatMap((e) => [...new Set([e.name, ...e.aliases].map((n) => n.toLowerCase().replace(/[\s-]/g, "")))]);
  expect(letters.filter((n, i) => letters.indexOf(n) !== i)).toEqual([]);
});
