/**
 * Ties drawings on the showcase page to the scroll position. One listener serves
 * the whole page: on each frame it first measures every part, then draws them, so
 * the browser never has to lay the page out twice.
 *
 * Drawings follow the scroll with a short glide, because a mouse wheel moves the
 * page in jumps. With less motion turned on each part is drawn once, at `rest`.
 *
 * Browsers can do some of this in CSS (scroll timelines), but not the lifter,
 * whose joints have to be worked out. One way for everything is easier to follow.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Place } from "../../lib/scrollStory";

interface Part {
  /** Where this part should be, from its place in the window. */
  measure: (place: Place, view: number) => number;
  draw: (at: number) => void;
  el: HTMLElement | SVGElement;
  now: number | null;
}

/** The share of the way left that is covered in one frame at 60 frames a second. */
const GLIDE = 0.22;
/** Closer than this is there. */
const CLOSE = 0.0008;

class Scrubber {
  private parts = new Set<Part>();
  private frame = 0;
  private last = 0;
  constructor(private root: HTMLElement) {}

  add(part: Part): () => void {
    this.parts.add(part);
    this.wake();
    return () => void this.parts.delete(part);
  }

  /** Draws on the next frame, and goes on until everything has arrived. */
  wake = () => {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.step);
  };

  private step = (time: number) => {
    // The same speed on 60 and 120 Hz screens.
    const share = 1 - Math.pow(1 - GLIDE, Math.max(1, time - this.last) / 16.7);
    this.last = time;
    const top = this.root.getBoundingClientRect().top;
    const view = this.root.clientHeight;
    const wanted = [...this.parts].map((part) => {
      const box = part.el.getBoundingClientRect();
      return { part, to: part.measure({ top: box.top - top, height: box.height }, view) };
    });
    let moving = false;
    for (const { part, to } of wanted) {
      if (part.now === to) continue;
      const from = part.now ?? to;
      part.now = Math.abs(to - from) < CLOSE ? to : from + (to - from) * share;
      if (part.now !== to) moving = true;
      part.draw(part.now);
    }
    this.frame = moving ? requestAnimationFrame(this.step) : 0;
  };

  stop() {
    cancelAnimationFrame(this.frame);
    this.parts.clear();
  }
}

const ScrubberOf = createContext<Scrubber | null>(null);

/** Goes around everything on the page that scrolls inside `root`. `still` turns the movement off. */
export function ScrubArea({ root, still, children }: { root: RefObject<HTMLElement | null>; still: boolean; children: ReactNode }) {
  const [scrubber, setScrubber] = useState<Scrubber | null>(null);
  useEffect(() => {
    const el = root.current;
    if (still || !el) return setScrubber(null);
    const made = new Scrubber(el);
    setScrubber(made);
    el.addEventListener("scroll", made.wake, { passive: true });
    // Fonts and the phone arrive late and move things.
    const sizes = new ResizeObserver(made.wake);
    sizes.observe(el);
    for (const child of el.children) sizes.observe(child);
    return () => {
      el.removeEventListener("scroll", made.wake);
      sizes.disconnect();
      made.stop();
    };
  }, [root, still]);
  return <ScrubberOf.Provider value={scrubber}>{children}</ScrubberOf.Provider>;
}

/**
 * Draws `ref`'s part of the page from its scroll position.
 *
 * @param rest what to draw when nothing should move, usually the finished drawing
 */
export function useScrub(ref: RefObject<HTMLElement | SVGElement | null>, measure: Part["measure"], draw: Part["draw"], rest = 1): void {
  const scrubber = useContext(ScrubberOf);
  const latest = useRef({ measure, draw });
  latest.current = { measure, draw };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!scrubber) return latest.current.draw(rest);
    return scrubber.add({ el, now: null, measure: (p, v) => latest.current.measure(p, v), draw: (n) => latest.current.draw(n) });
  }, [scrubber, ref, rest]);
}

/** Hands the position to the part's own CSS, as `--p`. */
export function useScrubStyle(ref: RefObject<HTMLElement | SVGElement | null>, measure: Part["measure"], rest = 1): void {
  useScrub(ref, measure, (at) => ref.current?.style.setProperty("--p", at.toFixed(4)), rest);
}
