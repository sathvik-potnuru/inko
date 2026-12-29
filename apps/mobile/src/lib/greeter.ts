/**
 * When Inko's cat says hello: "Hi" the very first time, and "Good morning" (or
 * afternoon, or evening) the first time they open Inko on every other day.
 */
import { create } from "zustand";
import { GREETINGS, wordsIn } from "./greetings";
import { dayKey } from "./stats";

export interface GreeterSettings {
  on: boolean;
  /** The last training day it said something, as a dayKey. */
  day: string | null;
  /** True once the person has used the switch in Me. Until then the cat stays away. */
  chosen: boolean;
}
/** Off until the person turns it on, so it never pops up when Inko opens or during a recording. */
export const GREETER_DEFAULT: GreeterSettings = { on: false, day: null, chosen: false };

/** Reads what the phone saved. Anything that isn't right falls back to the default. */
export function parseGreeter(json: string | undefined): GreeterSettings {
  try {
    const saved = JSON.parse(json ?? "{}") as Partial<Record<keyof GreeterSettings, unknown>>;
    // Settings saved before the switch was chosen meant "on" without anyone asking for it, so they read as off.
    const chosen = saved.chosen === true;
    return { on: chosen && saved.on === true, day: typeof saved.day === "string" ? saved.day : null, chosen };
  } catch {
    return GREETER_DEFAULT;
  }
}

/** True from giving a name until the cat has said hi. Not saved. */
export const useJustNamed = create<{ just: boolean }>(() => ({ just: false }));

export type DayPart = "morning" | "afternoon" | "evening";
export type Hello = "hi" | DayPart;

/** Morning starts at 4, when Inko's day does. */
export const dayPart = (hour: number): DayPart => (hour >= 4 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : "evening");

export function helloDue({ on, day }: GreeterSettings, now: Date, justNamed: boolean): Hello | null {
  if (!on) return null;
  // No day yet: someone who signed in to an account they had, or had Inko before the cat came.
  if (justNamed || !day) return "hi";
  return day === dayKey(now) ? null : dayPart(now.getHours());
}

export interface HelloWords {
  title: string;
  /** Empty except for "Hi". */
  more: string;
  /** The same without the name, for the voice server: a name doesn't have to go there. */
  aloud: string;
  lang: (typeof GREETINGS)[number]["lang"];
}

export function helloWords(kind: Hello, name: string, language: string | null): HelloWords {
  const words = wordsIn(language);
  const { lang, hello, lead } = words;
  const start = kind !== "hi" ? words[kind] : lang === "en" ? "Hi!" : hello;
  return { title: start.replace(/!$/, `, ${name}!`), more: kind === "hi" ? lead : "", aloud: kind === "hi" ? `${start} ${lead}` : start, lang };
}

/** How open the mouth is, 0 to 1, `ms` into talking. Uneven, so it looks like syllables and not like chewing. */
export function mouthAt(ms: number): number {
  const s = ms / 1000;
  return Math.max(0, Math.min(1, 0.45 + 0.4 * Math.sin(s * 21) + 0.35 * Math.sin(s * 13.7 + 1)));
}
/** About how long it takes to say something. */
export const talkMs = (text: string) => Math.max(1200, [...text].length * 68);
