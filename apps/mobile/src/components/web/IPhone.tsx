/**
 * An iPhone around whatever it's given, for the showcase page. Its proportions are measured
 * from Apple's own front view of an iPhone Pro in black.
 *
 * What makes it look like one, and not like a box with an outline:
 * - the edge is a dark metal band with a bright line along its middle, not one flat colour;
 * - the corners bend gently into the sides instead of being quarter circles;
 * - the glass catches a little light, so the black border and the island are darker than the
 *   screen. Inko's own black would hide both.
 */
import type { ReactNode } from "react";
import { equipmentArt as art } from "../../theme";
import styles from "./Showcase.module.css";

/** A little narrower than most, so the app's words come out larger once the phone is scaled. */
const SCREEN = { width: 360, height: 780 };
const EDGE = 12;
const RADIUS = 66;
/** The whole phone, in its own pixels. The page makes it smaller to fit. */
export const IPHONE = { width: SCREEN.width + 2 * EDGE, height: SCREEN.height + 2 * EDGE };
/** What's left for the app, between the island and the home bar. */
const [STATUS, HOME_BAR] = [52, 20];
export const APP = { width: SCREEN.width, height: SCREEN.height - STATUS - HOME_BAR };

/**
 * A rectangle with Apple's kind of corner: it starts to bend earlier than a quarter circle, and
 * passes through the same point halfway.
 *
 * @param inset how far inside the phone's outline
 */
function outline(width: number, height: number, radius: number, inset = 0): string {
  const [l, t, r, b] = [inset, inset, width - inset, height - inset];
  const far = (radius - inset) * 1.3;
  const near = far * 0.267;
  return `M${l + far} ${t}H${r - far}C${r - near} ${t} ${r} ${t + near} ${r} ${t + far}V${b - far}C${r} ${b - near} ${r - near} ${b} ${r - far} ${b}H${l + far}C${l + near} ${b} ${l} ${b - near} ${l} ${b - far}V${t + far}C${l} ${t + near} ${l + near} ${t} ${l + far} ${t}Z`;
}
const ring = (inset: number) => outline(IPHONE.width, IPHONE.height, RADIUS, inset);
const SCREEN_SHAPE = outline(SCREEN.width, SCREEN.height, RADIUS - EDGE);

/** Side, top and height: Action, volume up, volume down; power. */
const BUTTONS = [
  ["left", 159, 33],
  ["left", 221, 55],
  ["left", 294, 55],
  ["right", 240, 90],
] as const;
/** The lines across the band that let the aerials through. */
const AERIALS = [83, IPHONE.height - 83];

function Body() {
  const { width, height } = IPHONE;
  return (
    <svg className={styles.phoneBody} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        {/* Light from the top left, and a weaker one from the bottom right. */}
        <linearGradient id="phone-band" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2={height}>
          <stop offset="0" stopColor={art.iron[1]} />
          <stop offset="0.2" stopColor={art.black[1]} />
          <stop offset="0.5" stopColor={art.black[0]} />
          <stop offset="0.8" stopColor={art.black[1]} />
          <stop offset="1" stopColor={art.iron[1]} />
        </linearGradient>
        <linearGradient id="phone-shine" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2={height}>
          <stop offset="0" stopColor={art.steel[0]} />
          <stop offset="0.12" stopColor={art.steel[1]} />
          <stop offset="0.36" stopColor={art.steelLow} />
          <stop offset="0.6" stopColor={art.steel[1]} />
          <stop offset="0.84" stopColor={art.steelLow} />
          <stop offset="1" stopColor={art.steelHigh} />
        </linearGradient>
        <linearGradient id="phone-button" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={art.steelHigh} />
          <stop offset="0.07" stopColor={art.iron[2]} />
          <stop offset="0.5" stopColor={art.iron[1]} />
          <stop offset="0.93" stopColor={art.black[1]} />
          <stop offset="1" stopColor={art.steel[1]} />
        </linearGradient>
      </defs>
      {BUTTONS.map(([side, top, tall]) => (
        <rect key={top} x={side === "left" ? -3.2 : width - 2.8} y={top} width={6} height={tall} rx={1.4} fill="url(#phone-button)" />
      ))}
      <path d={ring(0)} fill="url(#phone-band)" />
      <g fill="none">
        <path d={ring(0.4)} stroke="url(#phone-shine)" strokeWidth={0.8} strokeOpacity={0.3} />
        {/* Wide and faint under narrow and bright: the metal is round, so its light fades to both sides. */}
        <path d={ring(3)} stroke="url(#phone-shine)" strokeWidth={4.4} strokeOpacity={0.3} />
        <path d={ring(3.3)} stroke="url(#phone-shine)" strokeWidth={2.4} strokeOpacity={0.4} />
        <path d={ring(3.4)} stroke="url(#phone-shine)" strokeWidth={0.9} strokeOpacity={0.9} />
        <path d={ring(5.7)} stroke={art.black[2]} strokeWidth={1.1} />
      </g>
      {AERIALS.map((y) =>
        [0, width - 6.2].map((x) => <rect key={`${x}${y}`} x={x} y={y - 3.5} width={6.2} height={7} fill={art.iron[2]} />),
      )}
      <path d={ring(6.2)} fill={art.dark} />
      {/* The speaker, a slit in the glass above the island. */}
      <rect x={width / 2 - 70} y={5.2} width={140} height={3.4} rx={1.7} fill={art.black[1]} />
    </svg>
  );
}

function StatusBar() {
  return (
    <div className={styles.status} style={{ height: STATUS }} aria-hidden="true">
      <span className={styles.clock}>9:41</span>
      <svg className={styles.signals} width="70" height="14" viewBox="0 0 70 14" fill="currentColor">
        <rect x="0" y="8.6" width="3.2" height="4.4" rx="1" />
        <rect x="4.8" y="6.4" width="3.2" height="6.6" rx="1" />
        <rect x="9.6" y="3.8" width="3.2" height="9.2" rx="1" />
        <rect x="14.4" y="1" width="3.2" height="12" rx="1" />
        <path d="M23.4 5.3a9.4 9.4 0 0 1 13.2 0M26 8.2a5.7 5.7 0 0 1 8 0" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M30 13l-2.3-2.4a3.3 3.3 0 0 1 4.6 0z" />
        <rect x="42.6" y="1.1" width="23" height="11.8" rx="3.8" fill="none" stroke="currentColor" opacity="0.4" />
        <rect x="44.4" y="2.9" width="19.4" height="8.2" rx="2.3" />
        <path d="M67 5v4.2q1.7-.6 1.7-2.1T67 5z" opacity="0.45" />
      </svg>
    </div>
  );
}

/** @param children the app, `APP` in size, and anything that covers it */
export function IPhone({ scale, children }: { scale: number; children: ReactNode }) {
  return (
    <div className={styles.phone} style={{ ...IPHONE, transform: `scale(${scale})` }}>
      <Body />
      <div className={styles.phoneScreen} style={{ ...SCREEN, left: EDGE, top: EDGE, clipPath: `path("${SCREEN_SHAPE}")` }}>
        <StatusBar />
        {children}
        <span className={styles.homeBar} aria-hidden="true" />
        <span className={styles.glass} aria-hidden="true" />
        {/* Above the light on the glass, so it stays the darkest thing on the phone. */}
        <span className={styles.island} aria-hidden="true">
          <span className={styles.lens} />
        </span>
      </div>
    </div>
  );
}
