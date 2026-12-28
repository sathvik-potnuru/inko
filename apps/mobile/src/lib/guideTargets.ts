/**
 * Where the parts of the screen are that a tip can point at.
 *
 * A screen names a part with `ref={guideRef("mic")}`. That only remembers it, so
 * it costs nothing outside the demo. A library such as driver.js finds parts by
 * their HTML, which the installed app doesn't have.
 */
import type { HostInstance } from "react-native";
import type { TargetId } from "./guide";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const parts = new Map<TargetId, HostInstance>();
const refs = new Map<TargetId, (node: HostInstance | null) => void>();

/** A ref that names a part. The same id always gives the same function, so React doesn't set it again on every draw. */
export function guideRef(id: TargetId): (node: HostInstance | null) => void {
  let ref = refs.get(id);
  if (!ref) {
    ref = (node) => void (node ? parts.set(id, node) : parts.delete(id));
    refs.set(id, ref);
  }
  return ref;
}

/** Where something is in the window, or null when it isn't on screen. */
export const measure = (node: HostInstance | null | undefined): Promise<Box | null> =>
  new Promise((resolve) => {
    if (!node) return resolve(null);
    node.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null));
  });

export const measurePart = (id: TargetId): Promise<Box | null> => measure(parts.get(id));

const GAP = 14;
const EDGE = 12;

/**
 * Where a tip goes: above what it points at in the lower half of the screen, and
 * below it in the upper half. `clear` is a larger part that must stay visible.
 */
export function placeTip(screen: { width: number; height: number }, tip: { width: number; height: number }, target: Box, clear: Box | null) {
  const middle = target.x + target.width / 2;
  const above = target.y + target.height / 2 > screen.height / 2;
  const edge = above ? Math.min(target.y, clear?.y ?? target.y) - GAP - tip.height : target.y + target.height + GAP;
  const left = Math.max(EDGE, Math.min(middle - tip.width / 2, screen.width - tip.width - EDGE));
  const top = Math.max(EDGE, Math.min(edge, screen.height - tip.height - EDGE));
  // The arrow keeps away from the tip's round corners.
  return { left, top, above, arrow: Math.max(24, Math.min(middle - left, tip.width - 24)) };
}
