import { EXERCISES } from "@inko/shared";
import { describe, expect, it, vi } from "vitest";
import { BODY_AREAS, gentlerOptions, injuriesHit, injuriesMentioned, injuryWarning, parseInjuries } from "../src/lib/injuries";
import { voiceCaution, wantsToStop } from "../src/lib/voice";

// expo-crypto needs a phone.
vi.mock("../src/lib/id", () => ({ newId: () => "id" }));

describe("warnings", () => {
  it("warns about exercises that load the injured part, and suggests ones that don't", () => {
    expect(injuriesHit("overhead_press", ["shoulder", "knee"])).toEqual(["shoulder"]);
    const warning = injuryWarning(["overhead_press", "leg_curl"], ["shoulder"])!;
    expect(warning.title).toBe("Careful with your shoulder");
    expect(warning.message).toContain("Overhead press");
    expect(warning.message).not.toContain("Leg curl can");
    for (const e of gentlerOptions("overhead_press", ["shoulder"])) expect(injuriesHit(e.id, ["shoulder"])).toEqual([]);
  });

  it("stays quiet when nothing is risky", () => {
    expect(injuryWarning(["leg_curl"], ["shoulder"])).toBeNull();
    expect(injuryWarning(["overhead_press"], [])).toBeNull();
  });

  it("only names exercises that exist, and every part has some", () => {
    // injuriesHit looks ids up in the map, so a wrong id would lower these counts.
    const counts = Object.fromEntries(BODY_AREAS.map((a) => [a, EXERCISES.filter((e) => injuriesHit(e.id, [a]).length).length]));
    expect(counts).toEqual({ shoulder: 52, elbow: 24, wrist: 28, neck: 10, lower_back: 31, hip: 34, knee: 23, ankle: 18 });
  });

  it("warns once by voice, when the exercise is new", () => {
    const exercise = { id: "x", exerciseId: "overhead_press", restSeconds: 0, notes: "", sets: [] };
    const empty = { id: "w", name: "W", routineId: null, startedAt: "", endedAt: null, notes: "", exercises: [] };
    const after = { ...empty, exercises: [exercise] };
    expect(voiceCaution(empty, after, ["shoulder"], "en")).toBe("Careful: Overhead press can load your shoulder.");
    expect(voiceCaution(empty, after, ["shoulder"], "hi")).toContain("कंधे");
    expect(voiceCaution(after, after, ["shoulder"], "en")).toBeNull();
  });
});

describe("hearing about an injury", () => {
  it.each([
    ["I have a shoulder injury", ["shoulder"]],
    ["My knee hurts", ["knee"]],
    ["Knee pain after the hip abduction machine", ["knee"]],
    ["Elbow pain, so back extensions today", ["elbow"]],
    ["No, I have a shoulder injury", ["shoulder"]],
    ["मेरे कंधे में दर्द है", ["shoulder"]],
    ["मेरे knee में चोट है", ["knee"]],
    ["నా భుజం నొప్పిగా ఉంది", ["shoulder"]],
    ["lower back pain and wrist pain", ["wrist", "lower_back"]],
  ])("%s", (said, areas) => expect(injuriesMentioned(said)).toEqual(areas));

  it.each(["Shoulder press 20 kilo, 10 reps", "Back squat 60 kilo", "My shoulder pain is gone", "I have no knee pain", "कंधे में दर्द नहीं है", "नाश्ते के बाद back squat"])(
    "ignores: %s",
    (said) => expect(injuriesMentioned(said)).toEqual([]),
  );
});

it("reads a damaged saved list as empty", () => {
  expect(parseInjuries(undefined)).toEqual([]);
  expect(parseInjuries("{oops")).toEqual([]);
  expect(parseInjuries('["knee","tail"]')).toEqual(["knee"]);
});

it("knows when to stop listening", () => {
  expect(wantsToStop("Stop listening")).toBe(true);
  expect(wantsToStop("hands-free बंद करो")).toBe(true);
  for (const said of ["hands-free நிறுத்து", "hands-free ನಿಲ್ಲಿಸು", "hands-free നിർത്തൂ", "ऐकणं बंद कर", "hands-free বন্ধ করো", "સાંભળવાનું બંધ કર", "hands-free ਬੰਦ ਕਰ", "hands-free ବନ୍ଦ କର"]) {
    expect(wantsToStop(said), said).toBe(true);
  }
  expect(wantsToStop("Bench 60 kilo, 8 reps")).toBe(false);
});
