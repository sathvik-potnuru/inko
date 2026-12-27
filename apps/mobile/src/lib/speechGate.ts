/**
 * Decides when someone starts and stops talking, from the microphone's level.
 * Hands-free mode uses it, so nobody has to tap. It runs on the phone, and
 * nothing is sent until speech was heard.
 */

/** How much louder than the room speech has to be, in decibels. */
const ABOVE_ROOM = 10;
/** Shorter sounds are a dropped plate or a cough. */
const START_MS = 250;
/** A pause this long means they're done. "60 kilo… 8 reps" has shorter ones. */
const END_MS = 1500;
/** The quietest and loudest a room may count as. */
const QUIET_ROOM = -60;
const LOUD_ROOM = -20;

export type Hearing = "quiet" | "speaking" | "ended";

export class SpeechGate {
  private room: number | null = null;
  private loudSince: number | null = null;
  private lastLoud = 0;
  private speaking = false;

  /**
   * @param level how loud it is now in dBFS: 0 is the loudest, about -160 is silence
   * @param now a time in ms
   */
  push(level: number, now: number): Hearing {
    const heard = Math.min(LOUD_ROOM, Math.max(QUIET_ROOM, level));
    // Drops to a quieter room at once and rises slowly, so speech doesn't become "the room".
    this.room = this.room === null || heard < this.room ? heard : this.speaking ? this.room : this.room + (heard - this.room) * 0.03;
    const loud = level > this.room + ABOVE_ROOM;

    if (this.speaking) {
      if (loud) this.lastLoud = now;
      return now - this.lastLoud >= END_MS ? "ended" : "speaking";
    }
    if (!loud) {
      this.loudSince = null;
      return "quiet";
    }
    this.loudSince ??= now;
    if (now - this.loudSince < START_MS) return "quiet";
    this.speaking = true;
    this.lastLoud = now;
    return "speaking";
  }
}
