/**
 * The line drawings on the showcase page. Between parts of the page, one line runs
 * across the floor and becomes a piece of the gym. It draws itself as the page
 * scrolls, and takes itself back when the page scrolls up.
 */
import { useRef, useState, type CSSProperties } from "react";
import { barShape } from "../../lib/barBend";
import { lastLift, passing, pinned, ramp, type Lifter } from "../../lib/scrollStory";
import { enamel } from "../../theme";
import styles from "./Showcase.module.css";
import { useScrub, useScrubStyle } from "./scrub";
import { barData, plateName, SteelBarbell, useBarBend } from "./SteelBarbell";

/** The floor is at 200. Each piece starts and ends on it, so the line never breaks. */
const PIECES = {
  dumbbell: ["M-1200 200H470V128Q470 116 482 116H518Q530 116 530 128V146H670V128Q670 116 682 116H718Q730 116 730 128V200H2400", "M530 170H670", "M530 170V200M670 170V200"],
  kettlebell: ["M-1200 200H560C522 184 516 128 556 104L548 62Q546 36 572 36H628Q654 36 652 62L644 104C684 128 678 184 640 200H2400", "M574 96L568 66Q567 56 578 56H622Q633 56 632 66L626 96Q600 88 574 96Z"],
  rack: ["M-1200 200H400V30H416V200H784V30H800V200H2400", "M300 72H900", "M330 40V104M346 30V114M854 30V114M870 40V104", "M470 150H730M500 150V200M700 150V200"],
} as const;

export function GymLine({ piece }: { piece: keyof typeof PIECES }) {
  const box = useRef<SVGSVGElement>(null);
  useScrubStyle(box, passing);
  return (
    <svg ref={box} className={styles.gymLine} viewBox="0 0 1200 220" aria-hidden="true">
      {PIECES[piece].map((d, i) => (
        // pathLength makes every line 1 long, so one CSS rule draws them all.
        <path key={d} d={d} pathLength={1} className={i === 0 ? styles.floorLine : styles.detailLine} />
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------

const PLATES = [enamel.chest, enamel.back, enamel.shoulders, enamel.legs, enamel.arms];
/** Plates get smaller towards the end of the bar, like on a real one. */
const PLATE_HEIGHTS = [150, 150, 132, 112, 92];

/**
 * How a set gets logged, with one pair of plates for each step. The bar stays in
 * view while the page scrolls, and the plates slide on from both ends. The bar bends
 * and bounces as each pair lands (src/lib/barBend.ts). In a narrow
 * window it's the steel barbell, without the paint.
 */
export function LoadedBar({ title, steps, wide }: { wide: boolean; title: string; steps: readonly { title: string; body: string }[] }) {
  const box = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const setLanded = useBarBend(bar, steps.length);
  /** How far away a plate starts, in the drawing's own units. */
  const away = wide ? 420 : 150;
  useScrub(box, pinned, (at) => {
    // The last bit of the way leaves the finished bar in view.
    const loaded = ramp(at, 0.04, 0.88) * steps.length;
    let landed = 0;
    steps.forEach((_, i) => {
      const on = ramp(loaded, i, i + 0.8);
      // Still moving when it arrives, so it lands instead of floating into place.
      const eased = 1 - (1 - on) ** 1.5;
      if (on > 0.96) landed = i + 1;
      for (const side of [-1, 1]) {
        const plate = bar.current?.querySelector<SVGElement>(`[data-plate="${plateName(i, side)}"]`);
        if (!plate) continue;
        plate.style.transform = `translateX(${(side * (1 - eased) * away).toFixed(1)}px)`;
        plate.style.opacity = String(Math.min(1, on * 3));
      }
      list.current?.children[i]?.setAttribute("data-on", on > 0.5 ? "yes" : "no");
    });
    setLanded(landed);
  });
  return (
    <section id="how" ref={box} className={styles.bar} aria-labelledby="how-title">
      <div className={styles.barStage}>
        <h2 id="how-title" className={styles.bigTitle}>
          {title}
        </h2>
        <div ref={bar}>
          {wide ? (
            <svg className={styles.barbell} viewBox="0 0 1200 180" aria-hidden="true" {...barData(600, 90, 180)}>
              <path data-shaft className={styles.barSteel} d={barShape(600, 90, 180, 0).shaft} />
              {[-1, 1].map((side) => (
                <g key={side} data-sleeve={side}>
                  <path className={styles.barSleeve} d={`M${600 + side * 180} 90H${600 + side * 450}`} />
                  <path className={styles.barCollar} d={`M${600 + side * 180} 72V108`} />
                  {PLATE_HEIGHTS.map((h, i) => {
                    const x = 600 + side * (206 + i * 40);
                    return (
                      <g key={i} data-plate={plateName(i, side)}>
                        <rect x={x - 17} y={90 - h / 2} width={34} height={h} rx={7} fill={PLATES[i]} />
                        <path className={styles.plateEdge} d={`M${x + side * 9} ${90 - h / 2 + 10}V${90 + h / 2 - 10}`} />
                      </g>
                    );
                  })}
                </g>
              ))}
            </svg>
          ) : (
            <SteelBarbell />
          )}
        </div>
        <ol ref={list} className={styles.barSteps}>
          {steps.map((s, i) => (
            <li key={s.title} className={styles.barStep} style={{ "--paint": PLATES[i] } as CSSProperties}>
              <span className={styles.stepTitle}>{s.title}</span>
              <span className={styles.stepBody}>{s.body}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const xy = (p: readonly [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

/**
 * The person doing the set, drawn in lines like the app's own "how to do it" figures and with
 * the same poses (`lib/moves.ts`). A barbell without anyone replaced it for a short while and
 * seemed to float.
 *
 * @param at where the lifter is in the story, from `lifterAt`
 */
export function LineLifter({ at }: { at: Lifter }) {
  return (
    <svg className={styles.lifter} viewBox="34 -28 128 167" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <path className={styles.benchLine} d="M52 98H128M64 98V138M116 98V138" style={{ opacity: at.bench }} />
      <path className={styles.bodyLine} d={`M${xy(at.hip)}L${xy(at.knee)}L${xy(at.foot)}h9`} />
      <path className={styles.bodyLine} d={`M${xy(at.hip)}L${xy(at.shoulder)}`} />
      <circle className={styles.bodyLine} cx={at.head[0]} cy={at.head[1]} r={8.5} />
      <g transform={`translate(${xy(at.hand)})`}>
        <circle r={15} fill={enamel.chest} />
        <circle className={styles.plateRing} r={10.5} />
        <circle className={styles.plateHole} r={2.6} />
      </g>
      {/* The arm is over the plate, so the hand is on the bar. */}
      <path className={styles.bodyLine} d={`M${xy(at.shoulder)}L${xy(at.elbow)}L${xy(at.hand)}`} />
    </svg>
  );
}

/** The same person at the end of the page, alone in the middle, pressing the bar overhead as the last words come in. */
export function LastLift() {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(() => lastLift(0));
  // The page ends soon after this comes in, so it has to be done by then.
  useScrub(box, ({ top, height }, view) => ramp(view - top, height * 0.35, Math.min(view * 0.8, height * 1.3)), (p) => setAt(lastLift(p)));
  return (
    <div ref={box} className={styles.lastLift}>
      <LineLifter at={at} />
    </div>
  );
}
