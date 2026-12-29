/**
 * Messages between the showcase page (`/about`) and the phone beside it, which
 * runs the demo in a frame. Only these few messages are understood, and only
 * from the page's own website (`components/PhoneBridge.tsx`).
 */

/** Pages the showcase can open on the phone. */
export const PHONE_PAGES = ["/", "/train", "/progress", "/community", "/recap"] as const;
export type PhonePage = (typeof PHONE_PAGES)[number];

/** From the showcase to the phone. */
export type ToPhone =
  | { from: "inko-showcase"; action: "open"; page: PhonePage }
  | { from: "inko-showcase"; action: "workout" }
  | { from: "inko-showcase"; action: "guide" }
  | { from: "inko-showcase"; action: "reset" }
  /** Guide mode shows the demo's tips; Try it myself puts them away and keeps them away. */
  | { from: "inko-showcase"; action: "tips"; on: boolean };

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
  if (data.action === "open") {
    const page = PHONE_PAGES.find((p) => p === data.page);
    return page ? { from: "inko-showcase", action: "open", page } : null;
  }
  if (data.action === "workout" || data.action === "guide" || data.action === "reset") return { from: "inko-showcase", action: data.action };
  if (data.action === "tips" && typeof data.on === "boolean") return { from: "inko-showcase", action: "tips", on: data.on };
  return null;
}

/** What the phone said, or null for anything else. */
export function readFromPhone(data: unknown): FromPhone | null {
  if (!isRecord(data) || data.from !== "inko-phone") return null;
  if (data.event === "touch") return { from: "inko-phone", event: "touch" };
  if (data.event === "state" && typeof data.path === "string" && typeof data.tips === "boolean") return { from: "inko-phone", event: "state", path: data.path, tips: data.tips };
  return null;
}
