/**
 * Decides when someone starts and stops talking, from the microphone's level,
 * so nobody has to tap to say they're done. It runs on the phone, and hands-free
 * sends nothing until speech was heard.
 */

/** How much louder than the room speech has to be, in decibels. */
const ABOVE_ROOM = 10;
/** Less sound than this is a dropped plate or a cough. */
const START_MS = 250;
/** Words have tiny gaps, as in "squat sixty", so a dip this short doesn't start the count again. */
const GAP_MS = 300;
/** A pause this long means they're done. "60 kilo… 8 reps" has shorter ones. */
const END_MS = 1500;
/** An answer to a question is short ("8 reps"), so Inko can go on sooner. */
export const ANSWER_END_MS = 1100;
/** The quietest and loudest a room may count as. */
const QUIET_ROOM = -60;
const LOUD_ROOM = -20;

export type Hearing = "quiet" | "speaking" | "ended";

export class SpeechGate {
  private room: number | null = null;
  private loudFor = 0;
  private before: number | null = null;
  private lastLoud = 0;
  private speaking = false;

  /** @param endMs how long a pause means they're done */
  constructor(private readonly endMs = END_MS) {}

  /**
   * @param level how loud it is now in dBFS: 0 is the loudest, about -160 is silence
   * @param now a time in ms
   */
  push(level: number, now: number): Hearing {
    const heard = Math.min(LOUD_ROOM, Math.max(QUIET_ROOM, level));
    // Drops to a quieter room at once and rises slowly, so speech doesn't become "the room".
    this.room = this.room === null || heard < this.room ? heard : this.speaking ? this.room : this.room + (heard - this.room) * 0.03;
    const loud = level > this.room + ABOVE_ROOM;

    const step = this.before === null ? 0 : now - this.before;
    this.before = now;

    if (this.speaking) {
      if (loud) this.lastLoud = now;
      return now - this.lastLoud >= this.endMs ? "ended" : "speaking";
    }
    if (!loud) {
      if (now - this.lastLoud >= GAP_MS) this.loudFor = 0;
      return "quiet";
    }
    this.loudFor += step;
    this.lastLoud = now;
    if (this.loudFor < START_MS) return "quiet";
    this.speaking = true;
    return "speaking";
  }
}
