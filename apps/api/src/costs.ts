/**
 * About what each request costs in Sarvam credits, worked out before it's sent.
 * One credit is ₹1. The daily credit limit adds these up.
 *
 * They're estimates, a little on the high side, from Sarvam's price list on
 * 28 December 2026. Sarvam doesn't tell us what a request cost. If the prices
 * change, change them here.
 */

/** Speech to text is ₹0.49 a minute. */
const PER_SECOND_HEARD = 0.49 / 60;
/** The app records 6,000 bytes a second. Counting fewer allows for clips that come out smaller. */
const BYTES_PER_SECOND = 4_000;
const LONGEST_CLIP_S = 30;
/** 105B reads about 3,000 tokens at ₹10 a million, and is sometimes asked twice. Prism adds almost nothing. */
const UNDERSTANDING = 0.06;
/** Bulbul V4 Flash is ₹2 for 1,000 characters. */
const PER_CHARACTER_SPOKEN = 2 / 1_000;
/** Document AI, Extract. */
const PER_PLAN_PAGE = 1;
/**
 * gemma4 is ₹35 for a million tokens in and ₹90 out. Sarvam doesn't say how many tokens a
 * photo is, so this allows for about 2,500, with the longest answer.
 */
const PER_PHOTO = 0.2;

/** @param audioBytes the size of the clip, or 0 if the command was typed */
export function commandCredits(audioBytes: number): number {
  return Math.min(LONGEST_CLIP_S, audioBytes / BYTES_PER_SECOND) * PER_SECOND_HEARD + UNDERSTANDING;
}

export const speechCredits = (text: string): number => text.length * PER_CHARACTER_SPOKEN;

export const photoCredits = (): number => PER_PHOTO;

export const planCredits = (pages: number): number => pages * PER_PLAN_PAGE;
