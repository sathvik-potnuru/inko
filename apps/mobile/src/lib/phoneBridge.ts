/**
 * Messages between the showcase page (`/about`) and the phone beside it, which
 * runs the demo in a frame. Only these few messages are understood, and only
 * from the page's own website (`components/PhoneBridge.tsx`).
 */

/** What the phone can play by itself: Home, then a workout with the guide's tips, then the charts. */
export const PLAY_STEPS = ["home", "start", "set", "fix", "finish", "progress"] as const;
export type PlayStep = (typeof PLAY_STEPS)[number];

/** From the showcase to the phone. */
export type ToPhone =
  /** Shows one step of the guide, as if someone had just done it. */
  | { from: "inko-showcase"; action: "play"; step: PlayStep }
  /** Someone wants to use the phone themselves: the tips go away and nothing plays. */
  | { from: "inko-showcase"; action: "mine" };

/**
 * From the phone to the showcase: the page it shows now and whether a tip is up,
 * sent when it starts and whenever either changes; or that someone touched it,
 * so the page stops moving it while they use it.
 */
export type FromPhone = { from: "inko-phone"; event: "state"; path: string; tips: boolean } | { from: "inko-phone"; event: "touch" };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** What the showcase asked for, or null for anything else. */
export function readToPhone(data: unknown): ToPhone | null {
  if (!isRecord(data) || data.from !== "inko-showcase") return null;
  if (data.action === "play") {
    const step = PLAY_STEPS.find((p) => p === data.step);
    return step ? { from: "inko-showcase", action: "play", step } : null;
  }
  if (data.action === "mine") return { from: "inko-showcase", action: "mine" };
  return null;
}

/** What the phone said, or null for anything else. */
export function readFromPhone(data: unknown): FromPhone | null {
  if (!isRecord(data) || data.from !== "inko-phone") return null;
  if (data.event === "touch") return { from: "inko-phone", event: "touch" };
  if (data.event === "state" && typeof data.path === "string" && typeof data.tips === "boolean") return { from: "inko-phone", event: "state", path: data.path, tips: data.tips };
  return null;
}
