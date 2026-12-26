import { bn } from "./bn";
import { en, type Strings } from "./en";
import { gu } from "./gu";
import { hi } from "./hi";
import { kn } from "./kn";
import { ml } from "./ml";
import { mr } from "./mr";
import { or } from "./or";
import { pa } from "./pa";
import { ta } from "./ta";
import { te } from "./te";

export type { Plural, Strings } from "./en";

export const STRINGS = { en, hi, mr, bn, gu, pa, ta, te, kn, ml, or } satisfies Record<string, Strings>;
export type Language = keyof typeof STRINGS;

export interface LanguageInfo {
  code: Language;
  /** In its own script, so people can find it whatever is on screen now. */
  name: string;
  english: string;
  /**
   * Who checked the wording: a GitHub name or initials. null means Beta.
   * Only a fluent speaker who has used the app in this language counts.
   */
  approvedBy: string | null;
}

export const LANGUAGES: readonly LanguageInfo[] = [
  { code: "en", name: "English", english: "English", approvedBy: "team" },
  { code: "hi", name: "हिन्दी", english: "Hindi", approvedBy: null },
  { code: "mr", name: "मराठी", english: "Marathi", approvedBy: null },
  { code: "bn", name: "বাংলা", english: "Bengali", approvedBy: null },
  { code: "gu", name: "ગુજરાતી", english: "Gujarati", approvedBy: null },
  { code: "pa", name: "ਪੰਜਾਬੀ", english: "Punjabi", approvedBy: null },
  { code: "ta", name: "தமிழ்", english: "Tamil", approvedBy: null },
  { code: "te", name: "తెలుగు", english: "Telugu", approvedBy: null },
  { code: "kn", name: "ಕನ್ನಡ", english: "Kannada", approvedBy: null },
  { code: "ml", name: "മലയാളം", english: "Malayalam", approvedBy: null },
  { code: "or", name: "ଓଡ଼ିଆ", english: "Odia", approvedBy: null },
];

export const isBeta = (code: Language) => LANGUAGES.find((l) => l.code === code)?.approvedBy === null;

type Keys<T> = { [K in keyof Strings]: Strings[K] extends T ? K : never }[keyof Strings];
export type TextKey = Exclude<Keys<string | { one: string; other: string }>, "months" | "weekdays">;
export type Values = Record<string, string | number>;

/**
 * Fills in one sentence. `n` also picks between the "one" and "other" form.
 *
 * All our languages use "one" for exactly 1. They disagree only about 0, which
 * reads fine in either form, so we don't need each language's full rule.
 */
export function translate(language: Language, key: TextKey, values: Values = {}): string {
  const entry = (STRINGS[language] as Strings)[key];
  const text = typeof entry === "string" ? entry : values.n === 1 ? entry.one : entry.other;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}

/**
 * Turns digits from any Indian script into 0-9, for example "६०" into "60".
 * In Unicode, the zero of each of these scripts sits at a position ending in 6.
 */
export function toAsciiDigits(text: string): string {
  return text.replace(/[\u0966-\u0d6f]/g, (char) =>
    /\p{Nd}/u.test(char) ? String((char.charCodeAt(0) - 6) % 16) : char,
  );
}
