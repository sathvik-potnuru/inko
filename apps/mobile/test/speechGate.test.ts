import { expect, it } from "vitest";
import { ANSWER_END_MS, SpeechGate, type Hearing } from "../src/lib/speechGate";

/** Plays [level, ms] parts, checking ten times a second like the recorder does. */
function play(...parts: [number, number][]): Hearing[] {
  const gate = new SpeechGate();
  const heard: Hearing[] = [];
  let now = 0;
  for (const [level, ms] of parts) for (let t = 0; t < ms; t += 100) heard.push(gate.push(level, (now += 100)));
  return heard;
}

it("ends after someone speaks and goes quiet", () => {
  const heard = play([-55, 1000], [-20, 2000], [-55, 2000]);
  expect(heard.slice(0, 10)).not.toContain("speaking");
  expect(heard).toContain("speaking");
  expect(heard.at(-1)).toBe("ended");
});

it("waits through a short pause in the middle of a set", () => {
  expect(play([-55, 1000], [-20, 1000], [-55, 1000], [-20, 1000])).not.toContain("ended");
});

it("ignores a dropped plate and steady gym noise", () => {
  expect(new Set(play([-50, 1000], [-10, 200], [-50, 2000]))).toEqual(new Set(["quiet"]));
  expect(new Set(play([-32, 8000]))).toEqual(new Set(["quiet"]));
});

it("hears speech over a loud room", () => {
  expect(play([-32, 1000], [-15, 1500], [-32, 1700]).at(-1)).toBe("ended");
});

it("doesn't hear a silent mic", () => {
  expect(new Set(play([-160, 5000]))).toEqual(new Set(["quiet"]));
});

it("hears a short sentence with tiny gaps between its words", () => {
  const words: [number, number][] = [[-20, 200], [-55, 100], [-22, 100], [-55, 200], [-20, 200]];
  expect(play([-55, 1000], ...words)).toContain("speaking");
});

it("doesn't add up sounds that are far apart", () => {
  const plates: [number, number][] = Array.from({ length: 5 }, () => [[-10, 100], [-55, 700]] as [number, number][]).flat();
  expect(new Set(play([-55, 1000], ...plates))).toEqual(new Set(["quiet"]));
});

it("ends an answer after a shorter pause", () => {
  const gate = new SpeechGate(ANSWER_END_MS);
  let now = 0;
  const all: Hearing[] = [];
  for (const [level, ms] of [[-55, 500], [-20, 800], [-55, 1200]] as const) for (let t = 0; t < ms; t += 100) all.push(gate.push(level, (now += 100)));
  expect(all.at(-1)).toBe("ended");
});

/** An answer to a question, with a mic that starts with a moment of pure silence. */
function playAnswer(...parts: [number, number][]): Hearing[] {
  const gate = new SpeechGate(ANSWER_END_MS);
  let now = 0;
  return parts.flatMap(([level, ms]) => Array.from({ length: ms / 100 }, () => gate.push(level, (now += 100))));
}

it("ends an answer in an ordinary room when the mic started with silence", () => {
  for (const room of [-55, -48, -42, -36]) {
    const heard = playAnswer([-160, 300], [room, 500], [-20, 800], [room, 2000]);
    expect(heard, `room at ${room}`).toContain("speaking");
    expect(heard.at(-1), `room at ${room}`).toBe("ended");
  }
});

it("doesn't take the room for a voice after the mic started with silence", () => {
  expect(new Set(playAnswer([-160, 300], [-45, 6000]))).toEqual(new Set(["quiet"]));
});

it("ends when the room gets louder while someone talks", () => {
  expect(playAnswer([-60, 500], [-20, 1000], [-42, 4000]).at(-1)).toBe("ended");
});

it("doesn't cut off a long sentence without pauses", () => {
  const words: [number, number][] = Array.from({ length: 20 }, () => [[-18, 300], [-26, 200]] as [number, number][]).flat();
  expect(playAnswer([-160, 300], [-40, 500], ...words)).not.toContain("ended");
});
