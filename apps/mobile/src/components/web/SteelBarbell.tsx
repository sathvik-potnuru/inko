/**
 * The barbell from Inko's promo video (assets/gym.jpg), drawn so that it can move:
 * steel, black rubber with an ivory ring, and bronze. The showcase page uses it in
 * narrow windows, where the line drawings are too small to look like more than a doodle.
 */
import { useEffect, useId, useRef, type RefObject } from "react";
import { barShape, bendFor, FULL_BEND, kick, settled, swing, type Spring } from "../../lib/barBend";
import { passing, ramp } from "../../lib/scrollStory";
import { darkColors, equipmentArt as art } from "../../theme";
import styles from "./Showcase.module.css";
import { useScrub, useScrubStyle } from "./scrub";

interface Plate {
  width: number;
  height: number;
  of: "rubber" | "bronze" | "iron";
  /** The ivory ring on the innermost plate. */
  ring?: boolean;
}

/** Leaves the middle free for the phone in front of it. */
const BEHIND_PHONE: readonly Plate[] = [
  { width: 21, height: 150, of: "rubber", ring: true },
  { width: 18, height: 150, of: "rubber" },
  { width: 12, height: 112, of: "bronze" },
];
/** One pair for each step of "How a set gets logged". */
const FIVE: readonly Plate[] = [
  { width: 21, height: 150, of: "rubber", ring: true },
  { width: 19, height: 150, of: "rubber" },
  { width: 15, height: 122, of: "bronze" },
  { width: 14, height: 100, of: "iron" },
  { width: 11, height: 76, of: "bronze" },
];
/** Where the shaft is rough, as gradient stops: place, and 1 for rough. */
const KNURL = [
  [0.09, 0],
  [0.09, 1],
  [0.34, 1],
  [0.34, 0],
  [0.66, 0],
  [0.66, 1],
  [0.91, 1],
  [0.91, 0],
] as const;
const GAP = 2;
const CENTRE = 195;
const Y = 80;

/** Where a drawing's shaft ends and its sleeves begin, in its own units. `bendBar` reads it back. */
export const barData = (centre: number, y: number, half: number) => ({ "data-bar": `${centre} ${y} ${half}` });

/** Bends the drawing inside `el`: its shaft becomes a curve, and each sleeve tilts with its plates. */
function bendBar(el: HTMLElement | null, angle: number): void {
  const svg = el?.querySelector<SVGElement>("[data-bar]");
  if (!svg) return;
  const [centre = 0, y = 0, half = 0] = svg.dataset.bar!.split(" ").map(Number);
  const { shaft, drop, degrees } = barShape(centre, y, half, angle);
  svg.querySelectorAll("[data-shaft]").forEach((line) => line.setAttribute("d", shaft));
  for (const side of [-1, 1]) {
    svg
      .querySelector(`[data-sleeve="${side}"]`)
      ?.setAttribute("transform", `translate(0 ${drop.toFixed(2)}) rotate(${(side * degrees).toFixed(3)} ${centre + side * half} ${y})`);
  }
}

/**
 * Makes the bar in `ref` react to its plates.
 *
 * @returns call it with how many of `pairs` have landed. The first call sets the bar without
 *   a bounce, so with less motion turned on it never moves.
 */
export function useBarBend(ref: RefObject<HTMLElement | null>, pairs: number): (landed: number) => void {
  const bar = useRef<{ spring: Spring; landed: number | null; frame: number; last: number }>({ spring: { angle: 0, speed: 0 }, landed: null, frame: 0, last: 0 });
  useEffect(() => {
    const at = bar.current;
    return () => {
      cancelAnimationFrame(at.frame);
      at.frame = 0;
    };
  }, []);
  return (landed) => {
    const at = bar.current;
    if (landed === at.landed) return;
    const share = landed / pairs;
    if (at.landed === null) {
      at.landed = landed;
      at.spring = { angle: bendFor(share), speed: 0 };
      return bendBar(ref.current, at.spring.angle);
    }
    at.spring = kick(at.spring, share, landed > at.landed ? 1 : -1);
    at.landed = landed;
    if (at.frame) return;
    at.last = performance.now();
    const step = (time: number) => {
      const now = at.landed! / pairs;
      at.spring = swing(at.spring, now, Math.max(0, time - at.last) / 1000);
      at.last = time;
      const done = settled(at.spring, now);
      if (done) at.spring = { angle: bendFor(now), speed: 0 };
      bendBar(ref.current, at.spring.angle);
      at.frame = done ? 0 : requestAnimationFrame(step);
    };
    at.frame = requestAnimationFrame(step);
  };
}

export const plateName = (i: number, side: number) => `${side < 0 ? "left" : "right"}${i}`;

/** @param set "phone" for the one behind the phone, "steps" for five pairs that can be moved one by one */
export function SteelBarbell({ set }: { set: "phone" | "steps" }) {
  const id = `b${useId().replace(/\W/g, "")}`;
  const plates = set === "phone" ? BEHIND_PHONE : FIVE;
  const collar = set === "phone" ? 122 : 88;
  const starts = plates.map((_, i) => collar + 6 + plates.slice(0, i).reduce((sum, p) => sum + p.width + GAP, 0));
  const end = starts[plates.length - 1]! + plates[plates.length - 1]!.width;
  const straight = barShape(CENTRE, Y, collar, 0).shaft;
  // Light comes from the left and above, as in the video.
  const across = (name: string, [high, mid, low]: readonly string[]) => (
    <linearGradient id={`${id}${name}`}>
      <stop offset="0" stopColor={low} />
      <stop offset="0.24" stopColor={high} />
      <stop offset="0.42" stopColor={mid} />
      <stop offset="1" stopColor={low} />
    </linearGradient>
  );
  const down = (name: string, [high, mid, low]: readonly string[]) => (
    <linearGradient id={`${id}${name}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={mid} />
      <stop offset="0.22" stopColor={high} />
      <stop offset="0.55" stopColor={mid} />
      <stop offset="1" stopColor={low} />
    </linearGradient>
  );
  const rect = (side: number, from: number, width: number, height: number, fill: string, rx = 1) => (
    <rect x={side < 0 ? CENTRE - from - width : CENTRE + from} y={Y - height / 2} width={width} height={height} rx={rx} fill={`url(#${id}${fill})`} />
  );
  return (
    <svg className={styles.steelBarbell} viewBox="0 0 390 160" aria-hidden="true" {...barData(CENTRE, Y, collar)}>
      <defs>
        {across("rubber", art.rubber)}
        {across("bronze", art.bronze)}
        {across("iron", art.iron)}
        {down("steel", art.steel)}
        {/* Keeps the knurling to two places, whatever the bar's shape. */}
        <linearGradient id={`${id}knurl`} gradientUnits="userSpaceOnUse" x1={CENTRE - collar} x2={CENTRE + collar} y1="0" y2="0">
          {KNURL.map(([at, on], i) => (
            <stop key={i} offset={at} stopColor={art.dark} stopOpacity={on} />
          ))}
        </linearGradient>
        <linearGradient id={`${id}shade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.3" stopColor={art.dark} stopOpacity="0" />
          <stop offset="1" stopColor={art.dark} stopOpacity="0.72" />
        </linearGradient>
      </defs>
      {/* Three lines make the round steel. A gradient can't follow a line that bends. */}
      <g fill="none">
        <path data-shaft d={straight} stroke={art.steel[1]} strokeWidth={7} />
        <path data-shaft d={straight} stroke={art.steel[2]} strokeWidth={2.4} transform="translate(0 2.3)" />
        <path data-shaft d={straight} stroke={art.steel[0]} strokeWidth={1.6} transform="translate(0 -1.6)" />
        {/* The rough part for the hands. */}
        <path data-shaft d={straight} pathLength={100} stroke={`url(#${id}knurl)`} strokeOpacity={0.45} strokeWidth={7} strokeDasharray={`${90 / collar / 2} ${150 / collar / 2}`} />
      </g>
      {[-1, 1].map((side) => (
        <g key={side} data-sleeve={side}>
          {rect(side, collar, end - collar + 10, 11, "steel")}
          {rect(side, collar, 5, 25, "steel", 1.5)}
          {plates.map((p, i) => (
            <g key={i} data-plate={plateName(i, side)}>
              {rect(side, starts[i]!, p.width, p.height, p.of, 4)}
              {p.ring ? <rect x={side < 0 ? CENTRE - starts[i]! - 11 : CENTRE + starts[i]! + 6} y={Y - p.height / 2} width={5} height={p.height} fill={darkColors.accent} /> : null}
              {rect(side, starts[i]!, p.width, p.height, "shade", 4)}
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}

/** Between parts of the page: a steel bar that grows from the middle. */
export function SteelLine() {
  const box = useRef<HTMLDivElement>(null);
  useScrubStyle(box, passing);
  return <div ref={box} className={styles.steelLine} aria-hidden="true" />;
}

/** How far the plates hang below a straight bar at full bend, as a share of the drawing's height. */
const HANG = (Math.tan(FULL_BEND) * (88 / 2 + 45)) / (2 * Y);

/**
 * The end of the page: the loaded bar comes off the floor as the last words arrive. As in a real
 * deadlift, the shaft bends first and the plates leave the floor only after that.
 */
export function LastBar() {
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useScrub(
    box,
    ({ top, height }, view) => ramp(view - top, height * 0.6, Math.min(view * 0.85, height * 1.6)),
    (at) => {
      const tight = ramp(at, 0, 0.3);
      bendBar(bar.current, bendFor(tight));
      bar.current?.style.setProperty("transform", `translateY(calc(${((1 - ramp(at, 0.3, 1)) * 90).toFixed(1)}px - ${(tight * HANG * 100).toFixed(2)}%))`);
    },
  );
  return (
    <div ref={box} className={styles.lastBar}>
      <div ref={bar}>
        <SteelBarbell set="steps" />
      </div>
    </div>
  );
}
