/**
 * Messages between the showcase page (`/about`) and the phone beside it, which
 * runs the demo in a frame. Only these few messages are understood, and only
 * from the page's own website (`components/PhoneBridge.tsx`).
 */

/** Pages the showcase can open on the phone. */
export const PHONE_PAGES = ["/", "/train", "/progress", "/community"] as const;
export type PhonePage = (typeof PHONE_PAGES)[number];

/** From the showcase to the phone. */
export type ToPhone =
  | { from: "inko-showcase"; action: "open"; page: PhonePage }
  | { from: "inko-showcase"; action: "workout" }
  | { from: "inko-showcase"; action: "guide" }
  | { from: "inko-showcase"; action: "reset" };

/** From the phone to the showcase: it has started, and the page it shows now. */
export interface FromPhone {
  from: "inko-phone";
  path: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** What the showcase asked for, or null for anything else. */
export function readToPhone(data: unknown): ToPhone | null {
  if (!isRecord(data) || data.from !== "inko-showcase") return null;
  if (data.action === "open") {
    const page = PHONE_PAGES.find((p) => p === data.page);
    return page ? { from: "inko-showcase", action: "open", page } : null;
  }
  if (data.action === "workout" || data.action === "guide" || data.action === "reset") return { from: "inko-showcase", action: data.action };
  return null;
}

/** The phone's page, or null for anything else. */
export function readFromPhone(data: unknown): FromPhone | null {
  return isRecord(data) && data.from === "inko-phone" && typeof data.path === "string" ? { from: "inko-phone", path: data.path } : null;
}
