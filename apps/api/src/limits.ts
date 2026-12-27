/**
 * How much voice people can use in a day. The link is public, so without this
 * a stranger could spend all our Sarvam credits.
 *
 * Only the rules are here. src/dailyUse.ts stores the counts on Cloudflare.
 */

/** "plans" are files read by Sarvam Vision. They cost more, so they have their own, lower limits. */
export type VoiceUse = "commands" | "speech" | "plans";

export interface DailyLimits {
  /** For one person. */
  each: number;
  /** For everyone together. The real safety net, because one person can make several guests. */
  everyone: number;
}

/** Where the counts are kept. Both work at once, so nothing can change in between. */
export interface CountStore {
  get(key: string): number;
  set(key: string, count: number): void;
}

/**
 * Counts one use if both limits allow it. A refused use isn't counted.
 *
 * @returns false if this person, or everyone together, has reached the limit
 */
export function takeOne(counts: CountStore, use: VoiceUse, userId: string, limits: DailyLimits): boolean {
  const mine = `${use}/user/${userId}`;
  const total = `${use}/everyone`;
  if (counts.get(mine) >= limits.each || counts.get(total) >= limits.everyone) return false;
  counts.set(mine, counts.get(mine) + 1);
  counts.set(total, counts.get(total) + 1);
  return true;
}

/** India is 5:30 ahead of UTC, and Inko's day starts at 4 AM. */
const DAY_SHIFT_MS = (5.5 - 4) * 60 * 60 * 1000;

/** The day a moment belongs to, such as "2026-12-27". It changes at 4 AM in India. */
export function voiceDay(now: number): string {
  return new Date(now + DAY_SHIFT_MS).toISOString().slice(0, 10);
}

/**
 * Reads a limit from the settings in wrangler.jsonc.
 *
 * @returns 0, which turns voice off, if it's missing or not a number. A mistake then can't cost credits.
 */
export function readLimit(setting: string | undefined): number {
  const limit = Number(setting);
  return Number.isInteger(limit) && limit > 0 ? limit : 0;
}
