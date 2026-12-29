/**
 * What stays in view while the opening and the five chapters scroll: the phone,
 * running the real demo, and a lifter drawn in lines. The scroll position moves
 * the lifter and turns the phone, and the phone plays the guide's step for each
 * chapter. A visitor who touches the phone takes over.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import { CHAPTERS, ease, lifterAt, ramp } from "../../lib/scrollStory";
import { readFromPhone, type PlayStep, type ToPhone } from "../../lib/phoneBridge";
import styles from "./Showcase.module.css";
import { bodyLines, LifterLines } from "./ShowcaseLines";
import { useScrub } from "./scrub";

/** The phone is drawn at this size, then made smaller to fit the window. */
/** A little narrower than most phones, so the app's words come out larger once the phone is scaled. */
const SCREEN = { width: 360, height: 760 };
const BEZEL = 10;
const FRAME = { width: SCREEN.width + 2 * BEZEL, height: SCREEN.height + 2 * BEZEL };
/** The bar at the top, the switch over the phone and the words under it. */
const AROUND_PHONE = 64 + 56 + 60;
/** Flicking past chapters shouldn't open each one's screen. */
const SETTLE_MS = 140;

export interface Phone {
  frame: RefObject<HTMLIFrameElement | null>;
  /** Whether the app in the phone has started and can be asked things. */
  ready: boolean;
  /** The guide plays with the scroll. Off once the visitor uses the phone. */
  playing: boolean;
  setPlaying: (on: boolean) => void;
  send: (ask: ToPhone) => void;
}

export function usePhone(): Phone {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const said = readFromPhone(e.data);
      if (said?.event === "touch") setPlaying(false);
      else if (said) setReady(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  const send = (ask: ToPhone) => frame.current?.contentWindow?.postMessage(ask, window.location.origin);
  return { frame, ready, playing, setPlaying, send };
}

/** Plays the chapter's step on the phone, once the scroll has settled on it. */
export function usePlay(phone: Phone, step: PlayStep): void {
  const { ready, playing } = phone;
  const send = useRef(phone.send);
  send.current = phone.send;
  useEffect(() => {
    if (!ready || !playing) return;
    const timer = setTimeout(() => send.current({ from: "inko-showcase", action: "play", step }), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [ready, playing, step]);
}

/**
 * @param show the part of the page this stays in view for
 * @param opening whether the page is still at its opening, whose words need the lifter's place
 * @param onStep called when another chapter reaches the middle of the window
 */
export function Stage({ phone, show, wide, opening, onStep }: { phone: Phone; show: RefObject<HTMLElement | null>; wide: boolean; opening: boolean; onStep: (step: PlayStep) => void }) {
  const scale = usePhoneScale(wide);
  const side = useRef<HTMLElement>(null);
  const turn = useRef<HTMLDivElement>(null);
  const lifter = useRef<SVGSVGElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  // The phone starts turned away at the back, comes to the front, and steps back at the end.
  useScrub(
    show,
    ({ top, height }, view) => ramp(-top, 0, view * 0.7) + ramp(-top, height - view * 1.18, height - view),
    (at) => {
      const away = at <= 1 ? 1 - ease(at) : -ease(at - 1);
      turn.current?.style.setProperty("transform", `rotateY(${(-24 * away).toFixed(2)}deg) rotateX(${(8 * Math.abs(away)).toFixed(2)}deg) translateZ(${(-110 * Math.abs(away)).toFixed(1)}px)`);
      // In a narrow window the opening's words need its place first.
      side.current?.style.setProperty("opacity", wide ? "1" : ramp(at, 0.75, 1).toFixed(3));
      lifter.current?.style.setProperty("opacity", ramp(at, 0.35, 1).toFixed(3));
    },
  );

  const chapters = () => [...(show.current?.querySelectorAll<HTMLElement>("[data-chapter]") ?? [])];

  // Which chapter is just below the middle of the window. Not part of the drawing, so the
  // phone also follows the page when less motion is turned on.
  const told = useRef(onStep);
  told.current = onStep;
  useEffect(() => {
    const all = chapters();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = all.indexOf(e.target as HTMLElement);
          if (e.isIntersecting) told.current(CHAPTERS[i]!);
          // Leaving the first chapter downwards is going back to the opening.
          else if (i === 0 && e.boundingClientRect.top > window.innerHeight / 2) told.current("home");
        }
      },
      { rootMargin: "-55% 0px -44.9% 0px" },
    );
    all.forEach((c) => watch.observe(c));
    return () => watch.disconnect();
    // The chapters never change.
  }, []);

  useScrub(
    show,
    (_, view) => {
      const boxes = chapters().map((c) => c.getBoundingClientRect());
      const line = view * 0.55;
      return boxes.reduce((sum, b) => sum + ramp(line - b.top, 0, b.height), 0);
    },
    (story) => {
      const at = lifterAt(story);
      const lines = bodyLines(at);
      const svg = lifter.current;
      if (!svg) return;
      for (const part of ["leg", "back", "arm"] as const) svg.querySelector(`[data-line="${part}"]`)?.setAttribute("d", lines[part]);
      for (const [part, p] of [["head", at.head], ["plate", at.hand]] as const) svg.querySelector(`[data-line="${part}"]`)?.setAttribute("transform", `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);
      svg.querySelector<SVGElement>("[data-bench]")!.style.opacity = String(at.bench);
      if (count.current) {
        count.current.textContent = at.reps === null ? "" : String(at.reps);
        count.current.parentElement!.style.opacity = at.reps ? "1" : "0";
      }
    },
  );

  const pick = (mine: boolean) => {
    phone.setPlaying(!mine);
    if (mine) phone.send({ from: "inko-showcase", action: "mine" });
  };

  return (
    <div className={styles.rail}>
      <div className={styles.stage} data-opening={opening ? "yes" : "no"}>
        <div className={styles.lifterBox} aria-hidden="true">
          <p className={styles.reps}>
            <span ref={count} />
            <small>reps</small>
          </p>
          <svg ref={lifter} className={styles.lifter} viewBox="34 -26 128 168">
            <path className={styles.lifterFloor} d="M-900 139H1100" />
            <path data-bench="" className={styles.bench} d="M52 98H128M64 98V138M116 98V138" />
            <LifterLines />
          </svg>
        </div>

        <aside ref={side} className={styles.phoneSide} aria-label={wide ? "Try Inko on this phone" : "Inko on a phone"}>
          {wide ? (
            <div className={styles.modes} role="group" aria-label="How to use the phone">
              <button type="button" className={styles.mode} aria-pressed={phone.playing} disabled={!phone.ready} onClick={() => pick(false)}>
                Plays as you scroll
              </button>
              <button type="button" className={styles.mode} aria-pressed={!phone.playing} disabled={!phone.ready} onClick={() => pick(true)}>
                Try it myself
              </button>
            </div>
          ) : null}
          <div className={styles.phoneBox} style={{ width: FRAME.width * scale, height: FRAME.height * scale }}>
            <div ref={turn} className={styles.turn}>
              <div className={styles.phone} style={{ width: FRAME.width, height: FRAME.height, padding: BEZEL, transform: `scale(${scale})` }}>
                <iframe
                  ref={phone.frame}
                  className={styles.screen}
                  src="/demo"
                  title="Inko demo with a made-up gym"
                  allow="microphone; autoplay"
                  // On a phone it's only watched: a finger on it must scroll the page.
                  tabIndex={wide ? undefined : -1}
                  style={wide ? undefined : { pointerEvents: "none" }}
                  width={SCREEN.width}
                  height={SCREEN.height}
                />
                {phone.ready ? null : (
                  <div className={styles.loading} role="status">
                    Opening the demo
                  </div>
                )}
              </div>
            </div>
          </div>
          {wide ? (
            <p className={styles.stageNote}>Sample data from a made-up gym. Nothing you do here is saved.</p>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

/** How much smaller the phone must be to fit the window, or the top of a phone's screen. */
function usePhoneScale(wide: boolean): number {
  const fit = () =>
    wide
      ? // Up to 1.2, so on a tall window the app is as easy to read as on a real phone.
        Math.min(1.2, Math.max(0.55, (window.innerHeight - AROUND_PHONE) / FRAME.height), (window.innerWidth * 0.32) / FRAME.width)
      : Math.min(0.75, (window.innerHeight * 0.5) / FRAME.height, (window.innerWidth * 0.54) / FRAME.width);
  const [scale, setScale] = useState(fit);
  useEffect(() => {
    const onResize = () => setScale(fit());
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [wide]);
  return scale;
}
