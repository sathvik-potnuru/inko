import { expect, it } from "vitest";
import { GREETINGS } from "../src/lib/greetings";
import { SIGN_IN_TEXT } from "../src/lib/signInText";

const SCRIPT: Record<string, RegExp> = {
  hi: /\p{Script=Devanagari}/u,
  mr: /\p{Script=Devanagari}/u,
  te: /\p{Script=Telugu}/u,
  ta: /\p{Script=Tamil}/u,
  kn: /\p{Script=Kannada}/u,
  ml: /\p{Script=Malayalam}/u,
  bn: /\p{Script=Bengali}/u,
  gu: /\p{Script=Gujarati}/u,
  pa: /\p{Script=Gurmukhi}/u,
  or: /\p{Script=Oriya}/u,
};

it("greets in English first, then in 10 Indian languages", () => {
  expect(GREETINGS[0].lang).toBe("en");
  expect(GREETINGS.slice(1).map((g) => g.lang).sort()).toEqual(Object.keys(SCRIPT).sort());
});

it("writes each greeting only in its own script", () => {
  for (const { lang, hello, lead } of GREETINGS.slice(1)) {
    const own = SCRIPT[lang]!;
    // Inko's name and the gym word "set" stay in English.
    const letters = `${hello}${lead}`.replace(/Inko|set/g, "").match(/\p{Letter}/gu) ?? [];
    expect(letters.filter((c) => !own.test(c)), lang).toEqual([]);
  }
});

it("writes the sign-in pages in each language's own script", () => {
  // Brands, and names of labels and buttons, which stay in English.
  const english = /Inko|Google|workouts?|routines|accounts?|email|password|guest|sign in/gi;
  for (const { lang } of GREETINGS.slice(1)) {
    const { problems, ...rest } = SIGN_IN_TEXT[lang];
    for (const [key, text] of Object.entries({ ...rest, ...problems })) {
      const letters = text.replace(english, "").match(/\p{Letter}/gu) ?? [];
      expect(letters.length, `${lang} ${key}`).toBeGreaterThan(2);
      expect(letters.filter((c) => !SCRIPT[lang]!.test(c)), `${lang} ${key}`).toEqual([]);
    }
  }
});
