/**
 * How much voice people can use in a day. The link is public, so without this
 * a stranger could spend all our Sarvam credits.
 *
 * Only the rules are here. src/dailyUse.ts stores the counts on Cloudflare.
 */

/** "photos" are meals, body reports and machines. "plans" are files read by Sarvam Vision. They cost more, so they have their own, lower limits. */
export type VoiceUse = "commands" | "speech" | "plans" | "photos";

export interface DailyLimits {
  /** For one person. */
  each: number;
  /** For everyone together. The real safety net, because one person can make several guests. */
  everyone: number;
  /** Sarvam credits for everyone together, across voice, plans and photos. */
  credits: number;
}

/** Where the counts are kept. Both work at once, so nothing can change in between. */
export interface CountStore {
  get(key: string): number;
  set(key: string, count: number): void;
}

/** Credits are added up in thousandths, because adding fractions drifts. */
const THOUSANDTHS = 1000;

/**
 * Counts one use if every limit allows it. A refused use isn't counted.
 *
 * @param cost about how many Sarvam credits this use needs
 * @returns false if this person, or everyone together, has reached a limit
 */
export function takeOne(counts: CountStore, use: VoiceUse, userId: string, limits: DailyLimits, cost: number): boolean {
  const mine = `${use}/user/${userId}`;
  const total = `${use}/everyone`;
  if (counts.get(mine) >= limits.each || counts.get(total) >= limits.everyone) return false;
  const spent = counts.get("credits") + Math.ceil(cost * THOUSANDTHS);
  if (spent > limits.credits * THOUSANDTHS) return false;
  counts.set("credits", spent);
  counts.set(mine, counts.get(mine) + 1);
  counts.set(total, counts.get(total) + 1);
  return true;
}

/**
 * Counts one use for everyone together, with no record of who it was. Used for
 * the month, which is what really caps our Sarvam bill: the daily limits alone
 * could be reached every day.
 *
 * @returns false if the limit is reached. A refused use isn't counted.
 */
export function takeShared(counts: CountStore, use: VoiceUse, limit: number): boolean {
  const total = `${use}/everyone`;
  if (counts.get(total) >= limit) return false;
  counts.set(total, counts.get(total) + 1);
  return true;
}

/** India is 5:30 ahead of UTC, and Inko's day starts at 4 AM. */
const DAY_SHIFT_MS = (5.5 - 4) * 60 * 60 * 1000;

/** The day a moment belongs to, such as "2026-12-27". It changes at 4 AM in India. */
export function voiceDay(now: number): string {
  return new Date(now + DAY_SHIFT_MS).toISOString().slice(0, 10);
}

/** The month a moment belongs to, such as "2026-12". It changes with the day, at 4 AM in India. */
export function voiceMonth(now: number): string {
  return voiceDay(now).slice(0, 7);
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
