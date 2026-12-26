import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { describeSet, isBeta, LANGUAGES, searchExercises, STRINGS, toAsciiDigits, translate, type Language, type Strings } from "../src";

const SCRIPT: Record<Exclude<Language, "en">, string> = {
  hi: "Devanagari", mr: "Devanagari", bn: "Bengali", gu: "Gujarati", pa: "Gurmukhi",
  ta: "Tamil", te: "Telugu", kn: "Kannada", ml: "Malayalam", or: "Oriya",
};
const OTHERS = Object.keys(SCRIPT) as Array<keyof typeof SCRIPT>;
/** Words that stay in Latin letters on purpose. */
const LATIN_ALLOWED = new Set(["Inko", "bench"]);

/** Every single sentence, with a path such as "streak.one". */
function sentences(strings: Strings): Map<string, string> {
  return new Map(
    Object.entries(strings).flatMap(([key, value]) =>
      typeof value === "string"
        ? [[key, value] as [string, string]]
        : Object.entries(value).map(([part, text]) => [`${key}.${part}`, text as string] as [string, string]),
    ),
  );
}
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
const english = sentences(STRINGS.en);

it("lists every language once", () => {
  expect(LANGUAGES.map((l) => l.code).sort()).toEqual(Object.keys(STRINGS).sort());
});

describe.each(OTHERS)("%s", (code) => {
  const own = sentences(STRINGS[code]);

  it("has every sentence, and none is empty", () => {
    expect([...own.keys()]).toEqual([...english.keys()]);
    expect([...own].filter(([, text]) => !text.trim())).toEqual([]);
  });

  it("keeps every {placeholder}", () => {
    const wrong = [...own].filter(([key, text]) => placeholders(text).join() !== placeholders(english.get(key)!).join());
    expect(wrong).toEqual([]);
  });

  it("uses only its own script", () => {
    const script = new RegExp(`^\\p{Script=${SCRIPT[code]}}$`, "u");
    const wrong = [...own].filter(([, text]) => {
      const plain = text.replace(/\{\w+\}/g, "").replace(/[A-Za-z]+/g, (word) => (LATIN_ALLOWED.has(word) ? "" : word));
      return [...plain].some((char) => /[\p{L}\p{M}]/u.test(char) && !script.test(char)) || ![...plain].some((char) => script.test(char));
    });
    expect(wrong).toEqual([]);
  });

  it("needs only the two plural forms we have", () => {
    const rule = new Intl.PluralRules(code);
    expect(rule.resolvedOptions().locale).toBe(code);
    expect([rule.select(1), rule.select(2), rule.select(5)]).toEqual(["one", "other", "other"]);
  });

  it("finds exercises by muscle in its own words", () => {
    expect(searchExercises(translate(code, "legs"), code).some((e) => e.id === "back_squat")).toBe(true);
  });

  it("reads its own digits", () => {
    const digits = new Intl.NumberFormat(`${code}-u-nu-${{ hi: "deva", mr: "deva", bn: "beng", gu: "gujr", pa: "guru", ta: "tamldec", te: "telu", kn: "knda", ml: "mlym", or: "orya" }[code]}`, { useGrouping: false });
    expect(digits.format(1234567890)).not.toBe("1234567890");
    expect(toAsciiDigits(digits.format(1234567890))).toBe("1234567890");
  });
});

it("fills in sentences", () => {
  expect(translate("en", "days_this_month", { n: 1 })).toBe("1 day trained this month");
  expect(translate("ta", "streak", { n: 3 })).toBe("தொடர்ந்து 3 நாட்கள்");
  expect(describeSet({ reps: 8, weight_kg: 62.5 }, "hi")).toBe("62.5 किलो × 8");
});

it("keeps Beta until someone approves", () => {
  expect(isBeta("en")).toBe(false);
  for (const l of LANGUAGES) expect(isBeta(l.code)).toBe(!l.approvedBy?.trim());
});

// ---- Text typed straight into a screen can't be translated ----

/** Good enough for our code style: words between tags, or in a text prop. */
const typedText = (code: string) => [
  ...code.matchAll(/>\s*([A-Z][^<>{}=;()]*)<\//g),
  ...code.matchAll(/\b(?:label|title|placeholder|aria-label)="([^"]*\p{L}{2}[^"]*)"/gu),
].map((m) => m[1]!.trim()).filter((text) => text !== "Inko");

it("notices text typed into a screen", () => {
  expect(typedText('<Txt bold>Add set</Txt><Button label="Save" />')).toEqual(["Add set", "Save"]);
});

it("has no text typed into the app's screens", () => {
  const root = join(import.meta.dirname, "../../../apps/mobile");
  const files = globSync("{app,src}/**/*.tsx", { cwd: root });
  expect(files.length).toBeGreaterThan(10);
  expect(files.flatMap((file) => typedText(readFileSync(join(root, file), "utf8")).map((text) => `${file}: ${text}`))).toEqual([]);
});
