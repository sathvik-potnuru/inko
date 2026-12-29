/**
 * What stays in view in a wide window while the opening and the five chapters scroll: the phone,
 * running the real demo, and a loaded steel barbell. The scroll position lifts
 * the barbell and turns the phone, and the phone plays the guide's step for each
 * chapter. A visitor who touches the phone takes over. A narrow window has no phone
 * (`ShowcaseSet.tsx`).
 */
import { type CSSProperties, useEffect, useRef, useState, type RefObject } from "react";
import { bendFor } from "../../lib/barBend";
import { barHeight, CHAPTERS, ease, lifterAt, ramp } from "../../lib/scrollStory";
import { readFromPhone, type PlayStep, type ToPhone } from "../../lib/phoneBridge";
import styles from "./Showcase.module.css";
import { APP, IPHONE, IPhone } from "./IPhone";
import { useScrub } from "./scrub";
import { bendBar, HANG, SteelBarbell } from "./SteelBarbell";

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

/** @param there whether the page shows the phone at all. A narrow window doesn't. */
export function usePhone(there: boolean): Phone {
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
  // Making the window wide again opens a new phone, which has to start first.
  useEffect(() => {
    if (!there) setReady(false);
  }, [there]);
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

const chaptersIn = (show: RefObject<HTMLElement | null>) => [...(show.current?.querySelectorAll<HTMLElement>("[data-chapter]") ?? [])];

/**
 * Tells which chapter is just below the middle of the window. Not part of the drawing, so
 * the page also follows along when less motion is turned on.
 */
export function useChapters(show: RefObject<HTMLElement | null>, onStep: (step: PlayStep) => void): void {
  const told = useRef(onStep);
  told.current = onStep;
  useEffect(() => {
    const all = chaptersIn(show);
    // Being told that something changed is enough. Counting from where the chapters are now
    // also gets jumps right, such as going back to the top from the last one.
    const watch = new IntersectionObserver(
      () => {
        const reached = all.filter((c) => c.getBoundingClientRect().top <= window.innerHeight * 0.55 + 1).length;
        told.current(reached === 0 ? "home" : CHAPTERS[reached - 1]!);
      },
      { rootMargin: "-55% 0px -44.9% 0px" },
    );
    all.forEach((c) => watch.observe(c));
    return () => watch.disconnect();
    // The chapters never change.
  }, []);
}

/**
 * Draws from how far the story has scrolled: 0 at its start, 1.5 halfway through the second chapter.
 *
 * @param rest what to draw when nothing should move
 */
export function useStory(show: RefObject<HTMLElement | null>, draw: (story: number) => void, rest?: number): void {
  useScrub(
    show,
    (_, view) => {
      const line = view * 0.55;
      return chaptersIn(show).reduce((sum, c) => {
        const b = c.getBoundingClientRect();
        return sum + ramp(line - b.top, 0, b.height);
      }, 0);
    },
    draw,
    rest,
  );
}

/** Lifts the barbell in `bar` inside its parent as the chapters scroll, and counts its reps in `count`. */
function useLift(show: RefObject<HTMLElement | null>, bar: RefObject<HTMLElement | null>, count: RefObject<HTMLElement | null>): void {
  useStory(
    show,
    (story) => {
      const at = lifterAt(story);
      const height = barHeight(at);
      if (bar.current) {
        const down = height * (bar.current.parentElement!.clientHeight - bar.current.offsetHeight);
        // Held up, a loaded bar bends. On the floor the plates carry themselves, so it's straight.
        const held = ramp(1 - height, 0, 0.08);
        bendBar(bar.current, bendFor(held));
        bar.current.style.setProperty("transform", `translateY(calc(${down.toFixed(1)}px - ${(held * HANG * 100).toFixed(2)}%))`);
      }
      if (count.current) {
        count.current.textContent = at.reps === null ? "" : String(at.reps);
        count.current.parentElement!.style.opacity = at.reps ? "1" : "0";
      }
    },
  );
}

/**
 * @param show the part of the page this stays in view for
 * @param opening whether the page is still at its opening, whose words need the barbell's place
 * @param onStep called when another chapter reaches the middle of the window
 */
export function Stage({ phone, show, opening, onStep }: { phone: Phone; show: RefObject<HTMLElement | null>; opening: boolean; onStep: (step: PlayStep) => void }) {
  const scale = usePhoneScale();
  const turn = useRef<HTMLDivElement>(null);
  const lift = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  // The phone starts turned away at the back, comes to the front, and steps back at the end.
  useScrub(
    show,
    ({ top, height }, view) => ramp(-top, 0, view * 0.7) + ramp(-top, height - view * 1.18, height - view),
    (at) => {
      const away = at <= 1 ? 1 - ease(at) : -ease(at - 1);
      const back = Math.abs(away);
      turn.current?.style.setProperty("transform", `rotateY(${(-24 * away).toFixed(2)}deg) rotateX(${(8 * back).toFixed(2)}deg) translateZ(${(-110 * back).toFixed(1)}px)`);
      lift.current?.style.setProperty("opacity", ramp(at, 0.35, 1).toFixed(3));
    },
  );

  useChapters(show, onStep);
  useLift(show, bar, count);

  const pick = (mine: boolean) => {
    phone.setPlaying(!mine);
    if (mine) phone.send({ from: "inko-showcase", action: "mine" });
  };

  return (
    <div className={styles.rail}>
      <div className={styles.stage} data-opening={opening ? "yes" : "no"}>
        <div ref={lift} className={styles.lift} style={{ "--phone": `${IPHONE.width * scale}px` } as CSSProperties} aria-hidden="true">
          <p className={styles.reps}>
            <span ref={count} />
            <small>reps</small>
          </p>
          <div className={styles.liftRoom}>
            <div ref={bar}>
              <SteelBarbell />
            </div>
          </div>
        </div>

        <aside className={styles.phoneSide} aria-label="Try Inko on this phone">
          <div className={styles.modes} role="group" aria-label="How to use the phone">
            <button type="button" className={styles.mode} aria-pressed={phone.playing} disabled={!phone.ready} onClick={() => pick(false)}>
              Plays as you scroll
            </button>
            <button type="button" className={styles.mode} aria-pressed={!phone.playing} disabled={!phone.ready} onClick={() => pick(true)}>
              Try it myself
            </button>
          </div>
          <div className={styles.phoneBox} style={{ width: IPHONE.width * scale, height: IPHONE.height * scale }}>
            <div ref={turn} className={styles.turn}>
              <IPhone scale={scale}>
                <iframe
                  ref={phone.frame}
                  className={styles.screen}
                  src="/demo"
                  title="Inko demo with a made-up gym"
                  allow="microphone; autoplay"
                  width={APP.width}
                  height={APP.height}
                />
                {phone.ready ? null : (
                  <div className={styles.loading} role="status">
                    Opening the demo
                  </div>
                )}
              </IPhone>
            </div>
          </div>
          <p className={styles.stageNote}>Sample data from a made-up gym. Nothing you do here is saved.</p>
        </aside>
      </div>
    </div>
  );
}

/** How large the phone can be in this window. */
function usePhoneScale(): number {
  const fit = () =>
    // Up to 1.2, so on a tall window the app is as easy to read as on a real phone.
    Math.min(1.2, Math.max(0.55, (window.innerHeight - AROUND_PHONE) / IPHONE.height), (window.innerWidth * 0.32) / IPHONE.width);
  const [scale, setScale] = useState(fit);
  useEffect(() => {
    const onResize = () => setScale(fit());
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return scale;
}
