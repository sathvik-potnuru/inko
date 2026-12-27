import { MAX_SPEECH_LENGTH, type SpeechRequest } from "@inko/shared";
import { beforeEach, expect, it, vi } from "vitest";
import { hush, say } from "../src/lib/speak";
import { useStore } from "../src/store";

const { playClip, stopClip, fetchSpeech } = vi.hoisted(() => ({
  playClip: vi.fn(async (_mp3: ArrayBuffer) => {}),
  stopClip: vi.fn(),
  fetchSpeech: vi.fn<(request: SpeechRequest, cancel: AbortSignal) => Promise<ArrayBuffer | null>>(),
}));
vi.mock("../src/lib/speaker", () => ({ playClip, stopClip, unlockSpeaker: () => {} }));
vi.mock("../src/lib/voiceApi", () => ({ fetchSpeech }));
vi.mock("../src/lib/id", () => ({ newId: () => "id" })); // expo-crypto needs a phone

beforeEach(() => {
  hush();
  vi.clearAllMocks();
  useStore.getState().resetAll();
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
  expect(fetchSpeech.mock.calls[0]![1].aborted).toBe(true);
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

it("uses the voice the person chose", async () => {
  fetchSpeech.mockResolvedValue(null);
  await say("Set 1.", "en");
  useStore.setState({ voice: "female" });
  await say("Set 2.", "hi");
  expect(fetchSpeech.mock.calls.map(([request]) => request)).toEqual([
    { text: "Set 1.", lang: "en", voice: "male" },
    { text: "Set 2.", lang: "hi", voice: "female" },
  ]);
});

it("says nothing, and spends nothing, when spoken replies are off", async () => {
  useStore.setState({ speakReplies: false });
  await say("Set 1.", "en");
  expect(fetchSpeech).not.toHaveBeenCalled();
  expect(playClip).not.toHaveBeenCalled();
});
