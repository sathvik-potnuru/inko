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
