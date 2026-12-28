/**
 * Language check. Fails when a voice reply is missing in a language or written
 * in the wrong script, and when Hindi or Telugu is spelled in English letters
 * anywhere in the app ("Kitne reps the?" instead of "कितने reps थे?").
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GREETINGS } from "../src/lib/greetings";
import { VOICE_TEXT, type ReplyLang } from "../src/lib/voiceText";

// Hindi's full stop "।" is also used in Bengali, Punjabi and Odia, so it counts for none.
const DEVANAGARI = /[\u0900-\u0963\u0966-\u097F]/;
const SCRIPT: Record<Exclude<ReplyLang, "en">, RegExp> = {
  hi: DEVANAGARI,
  mr: DEVANAGARI,
  te: /[\u0C00-\u0C7F]/,
  ta: /[\u0B80-\u0BFF]/,
  kn: /[\u0C80-\u0CFF]/,
  ml: /[\u0D00-\u0D7F]/,
  bn: /[\u0980-\u09FF]/,
  gu: /[\u0A80-\u0AFF]/,
  pa: /[\u0A00-\u0A7F]/,
  or: /[\u0B00-\u0B7F]/,
};
const LANGS = Object.keys(VOICE_TEXT) as ReplyLang[];

/** Every reply as [name, text]. Replies that take values get an exercise and two numbers. */
function replies(texts: object, prefix = ""): [string, string][] {
  return Object.entries(texts).flatMap(([key, value]): [string, string][] => {
    const name = prefix + key;
    if (typeof value === "string") return [[name, value]];
    if (typeof value === "function") return [[name, value.length === 1 && key === "setsDone" ? value(3) : value("Dip", 3, 2)]];
    return replies(value as object, `${name}.`);
  });
}

describe("voice replies", () => {
  it.each(LANGS)("%s has every reply", (lang) => {
    const names = replies(VOICE_TEXT[lang]).map(([name]) => name);
    expect(names.sort()).toEqual(replies(VOICE_TEXT.en).map(([name]) => name).sort());
  });

  it.each(LANGS)("%s is written in its own script", (lang) => {
    const wrong = replies(VOICE_TEXT[lang]).filter(([, text]) => {
      const own = lang === "en" ? null : SCRIPT[lang];
      const others = Object.values(SCRIPT).filter((script) => script !== own);
      return !text.trim() || others.some((script) => script.test(text)) || (own !== null && !own.test(text));
    });
    expect(wrong).toEqual([]);
  });

  it.each(LANGS)("%s keeps the exercise name and the numbers", (lang) => {
    const t = VOICE_TEXT[lang];
    for (const text of [t.timed("Dip"), t.weightNotSaved("Dip"), t.noWeightToChange("Dip"), t.alreadyLogged("Dip", 3)]) {
      expect(text).toContain("Dip");
    }
    expect(t.tooManyLogged("Dip", 3, 2)).toMatch(/Dip.*3.*2/);
    expect(t.setsDone(3)).toContain("3");
    expect(t.restLeft(45)).toContain("45");
    expect(t.spokenWeight("62.5", "kg")).toContain("62.5");
    expect(t.injuryCaution("Dip", "X")).toMatch(/Dip.*X/);
  });

  it.each(LANGS)("%s has different words for kilos and pounds", (lang) => {
    const t = VOICE_TEXT[lang];
    expect(t.howManyWeight("kg")).not.toBe(t.howManyWeight("lb"));
    expect(t.spokenWeight("5", "kg")).not.toBe(t.spokenWeight("5", "lb"));
  });

  it("covers every language on the sign-in pages", () => {
    expect([...LANGS].sort()).toEqual(GREETINGS.map((g) => g.lang).sort());
  });
});

/** Common Hindi and Telugu words that would show up if someone typed them in English letters. */
const ROMANISED =
  /\b(hai|hain|kya|kitne|kitna|karo|kiya|nahi|nahin|bolo|batao|achh?a|badhiya|shuru|yaad|pehl[ae]|phir|gaya|gaye|hafte|aaj|chalo|shabash|samajh|sunai|tumhara|namaste|cheppu|chesav|chesanu|enni|ledu|ayyindi|namaskaram)\b/i;

/** Every line of the app's code that matches, without comments. */
function linesWith(pattern: RegExp): string[] {
  const src = fileURLToPath(new URL("../src", import.meta.url));
  return readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .flatMap((file) => {
      const code = readFileSync(join(src, file), "utf8").replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, "");
      return code.split("\n").filter((line) => pattern.test(line)).map((line) => `${file}: ${line.trim()}`);
    });
}

it("never shows Hindi or Telugu in English letters", () => {
  expect(linesWith(ROMANISED)).toEqual([]);
});

/** Hindi verbs show whether the speaker is a man or a woman: "करता हूँ", "रही हूँ", "रखूँगा", "नहीं पाई". */
const GENDERED = /(?:[तथ][ाी]|रहा|रही) हूँ|[ूऊ]ँग[ाी]|पा(?:या|ई)(?![\p{L}\p{M}])/u;

it("never gives Inko a gender in Hindi, because people choose the voice", () => {
  for (const said of ["ट्रैक करता हूँ", "समझ रही हूँ", "याद रखूँगा", "जुड़ नहीं पाया"]) expect(said).toMatch(GENDERED);
  expect(linesWith(GENDERED)).toEqual([]);
});

it("never gives Inko a gender in Marathi, Gujarati or Punjabi either", () => {
  // "I do" and "I will", said by a man or a woman. Bengali, Odia and the southern languages have no such forms.
  const gendered = { mr: /(?<![\p{L}\p{M}])मी .*(?:तो|ते)(?![\p{L}\p{M}])/u, gu: /(?<![\p{L}\p{M}])હું .*(?:તો|તી)(?![\p{L}\p{M}])/u, pa: /[ਦਰ][ਾੀ] ਹਾਂ|ਾਂਗ[ਾੀ]/u };
  for (const lang of ["mr", "gu", "pa"] as const) {
    expect(replies(VOICE_TEXT[lang]).filter(([, text]) => gendered[lang].test(text))).toEqual([]);
  }
});
