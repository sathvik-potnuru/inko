import { describe, expect, it } from "vitest";
import { dayPart, GREETER_DEFAULT, helloDue, helloWords, mouthAt, parseGreeter } from "../src/lib/greeter";
import { GREETINGS } from "../src/lib/greetings";

describe("when the cat says hello", () => {
  it("says hi the first time, then greets by the time of day once a day", () => {
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour);
    const met = { on: true, day: "2026-12-29" };
    expect(helloDue(GREETER_DEFAULT, at(29, 9), true)).toBe("hi");
    expect(helloDue(GREETER_DEFAULT, at(29, 9), false)).toBe("hi");
    expect(helloDue(met, at(29, 20), false)).toBeNull();
    expect(helloDue(met, at(30, 7), false)).toBe("morning");
    expect(helloDue(met, at(30, 19), false)).toBe("evening");
    // Before 4 AM it's still the day before.
    expect(helloDue(met, at(30, 2), false)).toBeNull();
    expect(helloDue({ on: false, day: null }, at(30, 9), true)).toBeNull();
  });

  it("knows the parts of the day", () => {
    expect([3, 4, 11, 12, 16, 17, 23].map(dayPart)).toEqual(["evening", "morning", "morning", "afternoon", "afternoon", "evening", "evening"]);
  });

  it("survives being saved, and ignores anything broken", () => {
    expect(parseGreeter('{"on":false,"day":"2026-12-29"}')).toEqual({ on: false, day: "2026-12-29" });
    for (const bad of [undefined, "{", '{"on":1,"day":2}', "null"]) expect(parseGreeter(bad)).toEqual(GREETER_DEFAULT);
  });
});

describe("what it says", () => {
  it("uses the name on screen", () => {
    expect(helloWords("hi", "Asha", null).title).toBe("Hi, Asha!");
    expect(helloWords("morning", "Asha", "en")).toMatchObject({ title: "Good morning, Asha!", more: "" });
  });

  it.each(GREETINGS.map((g) => g.lang))("%s greets by name, and never sends the name to be spoken", (lang) => {
    for (const kind of ["hi", "morning", "afternoon", "evening"] as const) {
      const words = helloWords(kind, "Zed", lang);
      expect(words.title).toMatch(/, Zed!$/);
      expect(words.aloud).not.toContain("Zed");
      expect(words.aloud.length).toBeLessThan(200);
    }
  });

  it("opens and closes its mouth while talking", () => {
    const all = Array.from({ length: 100 }, (_, i) => mouthAt(i * 20));
    expect(Math.min(...all)).toBeLessThan(0.1);
    expect(Math.max(...all)).toBeGreaterThan(0.9);
  });
});
