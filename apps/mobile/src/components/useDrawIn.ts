/** Starts a chart's movement when it's scrolled into view, once each time the page is opened. */
import { useEffect, useRef, useState, type RefObject } from "react";
import { Dimensions, Platform, type HostInstance } from "react-native";
import { settle } from "../lib/drawIn";
import { useReducedMotion } from "../lib/platform";

/** How much of it must be on the screen. */
const SHARE = 0.35;
const LOOK_EVERY_MS = 200;

/** Turns true when the view is first on the screen, and stays true. */
export function useSeen(): { ref: RefObject<HostInstance | null>; seen: boolean } {
  const ref = useRef<HostInstance>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const view = ref.current;
    if (seen || !view) return;
    if (Platform.OS === "web") {
      // A browser that can't tell shows the finished chart. It must never stay empty.
      if (typeof IntersectionObserver === "undefined") return setSeen(true);
      const watch = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && setSeen(true), { threshold: SHARE });
      // On the web, a View's ref is the page's own element.
      watch.observe(view as unknown as Element);
      return () => watch.disconnect();
    }
    // Phones have no such observer, so it looks a few times a second until it's seen.
    const look = setInterval(() => {
      view.measureInWindow((_x, y, _w, h) => {
        if (h > 0 && y + h * SHARE < Dimensions.get("window").height && y + h * (1 - SHARE) > 0) setSeen(true);
      });
    }, LOOK_EVERY_MS);
    return () => clearInterval(look);
  }, [seen]);
  return { ref, seen };
}

/** Calls `step` with 0 to 1 on every frame. Returns what stops it. */
function play(ms: number, step: (t: number) => void): () => void {
  let start = 0;
  let frame = requestAnimationFrame(function tick(now) {
    start ||= now;
    const t = Math.min(1, (now - start) / ms);
    step(t);
    if (t < 1) frame = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(frame);
}

/**
 * @param data draws it again when this changes, such as another exercise's numbers
 * @returns `t` from 0 to 1. With less motion turned on it's 1 at once.
 */
export function useDrawIn(data = "", ms = 1000): { ref: RefObject<HostInstance | null>; t: number } {
  const { ref, seen } = useSeen();
  const calm = useReducedMotion();
  const [now, setNow] = useState({ data, t: 0 });
  useEffect(() => {
    if (!seen || calm !== false) return;
    return play(ms, (t) => setNow({ data, t }));
  }, [seen, calm, data, ms]);
  return { ref, t: calm ? 1 : now.data === data ? now.t : 0 };
}

/** A number that moves to its new value from wherever it is, such as a ring when a set is ticked. */
export function useGlide(target: number, ms = 700): { ref: RefObject<HostInstance | null>; value: number } {
  const { ref, seen } = useSeen();
  const calm = useReducedMotion();
  const [value, setValue] = useState(0);
  const latest = useRef(0);
  useEffect(() => {
    if (!seen || calm !== false) return;
    const from = latest.current;
    return play(ms, (t) => {
      latest.current = from + (target - from) * settle(t);
      setValue(latest.current);
    });
  }, [seen, calm, target, ms]);
  return { ref, value: calm ? target : value };
}
