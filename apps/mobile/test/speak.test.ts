import { MAX_SPEECH_LENGTH } from "@inko/shared";
import { beforeEach, expect, it, vi } from "vitest";
import { hush, say } from "../src/lib/speak";

const { playClip, stopClip, fetchSpeech } = vi.hoisted(() => ({
  playClip: vi.fn(async (_mp3: ArrayBuffer) => {}),
  stopClip: vi.fn(),
  fetchSpeech: vi.fn<(text: string, lang: string, cancel: AbortSignal) => Promise<ArrayBuffer | null>>(),
}));
vi.mock("../src/lib/speaker", () => ({ playClip, stopClip, unlockSpeaker: () => {} }));
vi.mock("../src/lib/voiceApi", () => ({ fetchSpeech }));

beforeEach(() => {
  hush();
  vi.clearAllMocks();
});

/** A clip that arrives only when the test says so. */
function slowClip() {
  let arrive!: (clip: ArrayBuffer | null) => void;
  fetchSpeech.mockReturnValueOnce(new Promise((resolve) => (arrive = resolve)));
  return arrive;
}

it("plays the reply", async () => {
  const clip = new ArrayBuffer(8);
  fetchSpeech.mockResolvedValueOnce(clip);
  await say("Set 1.", "en");
  expect(playClip).toHaveBeenCalledExactlyOnceWith(clip);
});

it("stays quiet if the mic was tapped while the reply was on its way", async () => {
  const arrive = slowClip();
  const saying = say("Set 1.", "en");
  hush();
  arrive(new ArrayBuffer(8));
  await saying;
  expect(fetchSpeech.mock.calls[0]![2].aborted).toBe(true);
  expect(playClip).not.toHaveBeenCalled();
});

it("plays only the newest reply, even if an older one arrives later", async () => {
  const arrive = slowClip();
  const old = say("Set 1.", "en");
  const clip = new ArrayBuffer(4);
  fetchSpeech.mockResolvedValueOnce(clip);
  await say("Set 2.", "en");
  arrive(new ArrayBuffer(8));
  await old;
  expect(playClip).toHaveBeenCalledExactlyOnceWith(clip);
});

it("never fails the voice command when the voice doesn't work", async () => {
  fetchSpeech.mockResolvedValueOnce(null);
  await say("Set 1.", "en");
  expect(playClip).not.toHaveBeenCalled();

  fetchSpeech.mockResolvedValueOnce(new ArrayBuffer(8));
  playClip.mockRejectedValueOnce(new Error("The browser blocked it"));
  await expect(say("Set 2.", "en")).resolves.toBeUndefined();
});

it("doesn't ask the server for text it would refuse", async () => {
  await say("a".repeat(MAX_SPEECH_LENGTH + 1), "en");
  expect(fetchSpeech).not.toHaveBeenCalled();
});
