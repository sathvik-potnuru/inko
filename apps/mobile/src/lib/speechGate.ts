/**
 * Decides when someone starts and stops talking, from the microphone's level,
 * so nobody has to tap to say they're done. It runs on the phone, and hands-free
 * sends nothing until speech was heard.
 *
 * There's no fixed level for "quiet": a gym with music is louder than a whisper at
 * home. So it learns how loud the room is, and speech is what's clearly louder.
 */

/** How much louder than the room speech has to be, in decibels. */
const ABOVE_ROOM = 10;
/** Less sound than this is a dropped plate or a cough. One check longer than it sounds, because two checks are averaged. */
const START_MS = 350;
/** Words have tiny gaps, as in "squat sixty", so a dip this short doesn't start the count again. */
const GAP_MS = 300;
/** A pause this long means they're done. "60 kilo… 8 reps" has shorter ones. */
const END_MS = 1500;
/** An answer to a question is short ("8 reps"), so Inko can go on sooner. */
export const ANSWER_END_MS = 1100;
/** The quietest and loudest a room may count as. */
const QUIET_ROOM = -60;
const LOUD_ROOM = -20;
/** A mic that has just opened often gives pure silence for a moment. No real room is this quiet. */
const NO_SOUND = -100;
/** While someone talks, the room is learned again from this much of the latest sound. */
const RECENT_MS = 3000;
/** The quietest fifth of that is the room: people pause between words, but a fan or music doesn't. */
const ROOM_SHARE = 0.2;
/** Sound this close to the loudest word is still the voice, so a long sentence isn't taken for the room. */
const NEAR_VOICE = 10;

export type Hearing = "quiet" | "speaking" | "ended";

/** The average of two levels. Decibels can't be averaged directly, so it goes through power. */
const average = (a: number, b: number): number => 10 * Math.log10((10 ** (a / 10) + 10 ** (b / 10)) / 2);

export class SpeechGate {
  /** How loud the room is, or null before the first sound. */
  private room: number | null = null;
  private loudFor = 0;
  private before: number | null = null;
  private lastLoud = 0;
  private speaking = false;
  private lastLevel: number | null = null;
  /** The loudest word so far. */
  private voice = NO_SOUND;
  private recent: { level: number; at: number }[] = [];

  /** @param endMs how long a pause means they're done */
  constructor(private readonly endMs = END_MS) {}

  /**
   * @param level how loud it is now in dBFS: 0 is the loudest, about -160 is silence
   * @param now a time in ms
   */
  push(level: number, now: number): Hearing {
    const step = this.before === null ? 0 : now - this.before;
    this.before = now;

    const loud = this.isLoud(level, now);
    if (this.speaking) {
      if (loud) this.lastLoud = now;
      return now - this.lastLoud >= this.endMs ? "ended" : "speaking";
    }
    if (!loud) {
      if (now - this.lastLoud >= GAP_MS) {
        this.loudFor = 0;
        this.voice = NO_SOUND; // That was a plate, not a voice.
      }
      return "quiet";
    }
    this.loudFor += step;
    this.lastLoud = now;
    if (this.loudFor < START_MS) return "quiet";
    this.speaking = true;
    return "speaking";
  }

  /** Whether this is louder than the room. Learns the room and the voice on the way. */
  private isLoud(raw: number, now: number): boolean {
    // Pure silence says nothing about the room. When it did, every sound after it counted as
    // speech and the mic stayed on until the time limit.
    if (raw <= NO_SOUND) return false;
    // A browser measures only 20 ms each time, so one reading alone jumps up and down.
    const level = this.lastLevel === null ? raw : average(raw, this.lastLevel);
    this.lastLevel = raw;
    this.recent.push({ level, at: now });
    while (now - this.recent[0]!.at > RECENT_MS) this.recent.shift();

    // Drops to a quieter room at once and rises slowly, so speech doesn't become "the room".
    const heard = Math.min(LOUD_ROOM, Math.max(QUIET_ROOM, level));
    if (this.room === null || heard < this.room) this.room = heard;
    else if (!this.speaking) this.room += (heard - this.room) * 0.03;

    let limit = this.room + ABOVE_ROOM;
    if (this.speaking) {
      // The room can get louder while someone talks: music starts, or the phone turns its mic up.
      const louder = Math.min(this.recentRoom() + ABOVE_ROOM, this.voice - NEAR_VOICE);
      limit = Math.max(limit, louder);
    }
    const loud = level > limit;
    if (loud) this.voice = Math.max(this.voice, level);
    return loud;
  }

  /** How loud the room is now, from the quiet moments between words. */
  private recentRoom(): number {
    const levels = this.recent.map((r) => r.level).sort((a, b) => a - b);
    return Math.min(LOUD_ROOM, levels[Math.floor(levels.length * ROOM_SHARE)]!);
  }
}
