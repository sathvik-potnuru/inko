/**
 * Gym equipment, drawn like the barbell in the Inko video: steel, rubber and
 * bronze under one light from above, on a dark tile in both themes. The muscle
 * group's colour is the stripe, the padding or the grip.
 */
import type { MuscleGroup } from "@inko/shared";
import { useId, type ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { equipmentOf, type Equipment } from "../lib/equipment";
import { exerciseById } from "../lib/exercises";
import { darkMuscles, equipmentArt as art } from "../theme";

interface Paint {
  /** Steel lit from above, for level bars. */
  steel: string;
  /** Steel lit from the left, for posts. */
  post: string;
  /** A plate or weight seen from its edge. */
  rubber: string;
  bronze: string;
  /** A round plate or ball seen from the front. */
  face: string;
  pad: string;
  color: string;
}

/** The same colour in shadow. */
const darker = (hex: string) => `#${(hex.slice(1).match(/../g) ?? []).map((c) => Math.round(parseInt(c, 16) * 0.5).toString(16).padStart(2, "0")).join("")}`;

/** A pair of things, mirrored left and right. */
const both = (half: ReactNode) => (
  <>
    {half}
    <G transform="translate(48 0) scale(-1 1)">{half}</G>
  </>
);

/** Two plates and a collar on the left end of a bar. */
const loadedEnd = (p: Paint) => (
  <>
    <Rect x={-1} y={22} width={5} height={4} rx={1} fill={p.steel} />
    <Rect x={1.8} y={14} width={3.4} height={20} rx={1.4} fill={p.bronze} />
    <Rect x={5.5} y={8} width={5} height={32} rx={1.9} fill={p.rubber} />
    <Rect x={7.4} y={8.4} width={1.5} height={31.2} fill={p.color} />
    <Rect x={10.8} y={20.2} width={2.2} height={7.6} rx={0.8} fill={p.steel} />
  </>
);

/** A round plate from the front. */
const roundPlate = (p: Paint, x: number, y: number, r: number) => (
  <>
    <Circle cx={x} cy={y} r={r} fill={p.face} />
    <Circle cx={x} cy={y} r={r * 0.74} fill="none" stroke={p.color} strokeWidth={1.5} />
    <Circle cx={x} cy={y} r={r * 0.3} fill={p.steel} />
    <Circle cx={x} cy={y} r={r * 0.12} fill={art.dark} />
  </>
);

const DRAW: Record<Equipment, (p: Paint) => ReactNode> = {
  barbell: (p) => (
    <>
      <Rect x={10} y={22.6} width={28} height={2.8} fill={p.steel} />
      {both(loadedEnd(p))}
    </>
  ),
  dumbbell: (p) => (
    <G transform="rotate(-28 24 24)">
      <Rect x={14} y={21} width={20} height={6} rx={2} fill={p.steel} />
      {[19, 21.5, 24, 26.5, 29].map((x) => (
        <Line key={x} x1={x} y1={21.4} x2={x} y2={26.6} stroke={art.dark} strokeOpacity={0.35} strokeWidth={0.8} />
      ))}
      {both(
        <>
          <Path d="M3 18 L5.5 14 H14 L16.5 18 V30 L14 34 H5.5 L3 30 Z" fill={p.rubber} />
          <Path d="M3 18 L5.5 14 H14 L16.5 18 Z" fill={art.shine} fillOpacity={0.22} />
          <Rect x={12.6} y={14.6} width={1.8} height={18.8} fill={p.color} />
        </>,
      )}
    </G>
  ),
  ez_bar: (p) => (
    <>
      <Path d="M11 24 H16 L20 19.5 L24 25.5 L28 19.5 L32 24 H37" fill="none" stroke={art.steelLow} strokeWidth={4} strokeLinejoin="round" />
      <Path d="M11 23.4 H16 L20 18.9 L24 24.9 L28 18.9 L32 23.4 H37" fill="none" stroke={art.steelHigh} strokeWidth={2} strokeLinejoin="round" />
      {both(loadedEnd(p))}
    </>
  ),
  t_bar: (p) => (
    <>
      <Rect x={3} y={39} width={15} height={4} rx={1.5} fill={p.rubber} />
      <Line x1={8} y1={39} x2={38} y2={12} stroke={art.steelLow} strokeWidth={4.2} strokeLinecap="round" />
      <Line x1={8} y1={38} x2={38} y2={11} stroke={art.steelHigh} strokeWidth={1.8} strokeLinecap="round" />
      <Line x1={31} y1={5} x2={44} y2={19} stroke={art.steelLow} strokeWidth={4} strokeLinecap="round" />
      <Line x1={31} y1={5} x2={34.5} y2={8.8} stroke={p.color} strokeWidth={4.4} strokeLinecap="round" />
      <Line x1={40.5} y1={15.2} x2={44} y2={19} stroke={p.color} strokeWidth={4.4} strokeLinecap="round" />
      {roundPlate(p, 21, 27.5, 10.5)}
    </>
  ),
  cable: (p) => (
    <>
      <Rect x={6} y={5} width={3.4} height={38} rx={1} fill={p.post} />
      <Rect x={20.6} y={5} width={3.4} height={38} rx={1} fill={p.post} />
      <Rect x={5} y={4} width={33} height={4} rx={1.2} fill={p.steel} />
      <Rect x={3} y={41} width={24} height={3.4} rx={1.2} fill={p.rubber} />
      {[20, 24.2, 28.4, 32.6, 36.8].map((y, i) => (
        <Rect key={y} x={9} y={y} width={12} height={3.6} rx={0.7} fill={i === 1 ? p.color : p.bronze} />
      ))}
      <Line x1={15} y1={8} x2={15} y2={20} stroke={art.steelHigh} strokeWidth={1} />
      <Line x1={37} y1={9} x2={37} y2={25} stroke={art.steelHigh} strokeWidth={1.1} />
      <Circle cx={35} cy={9} r={4} fill={p.face} />
      <Circle cx={35} cy={9} r={1.4} fill={p.steel} />
      <Path d="M37 25 L30.5 34 H43.5 Z" fill="none" stroke={art.steelHigh} strokeWidth={1.8} strokeLinejoin="round" />
      <Rect x={29} y={32.4} width={16} height={4} rx={2} fill={p.color} />
    </>
  ),
  leg_press: (p) => (
    <>
      <Line x1={14} y1={43} x2={43} y2={16} stroke={art.steelLow} strokeWidth={3.6} strokeLinecap="round" />
      <Line x1={14} y1={42.2} x2={43} y2={15.2} stroke={art.steelHigh} strokeWidth={1.4} strokeLinecap="round" />
      <Rect x={3} y={42} width={38} height={3} rx={1.2} fill={p.rubber} />
      <G transform="rotate(-24 9 25)">
        <Rect x={5} y={13} width={7} height={22} rx={3} fill={p.pad} />
      </G>
      <Rect x={11} y={33} width={15} height={6.4} rx={3} fill={p.pad} />
      <G transform="rotate(47 29 17)">
        <Rect x={17} y={14.5} width={23} height={5} rx={1.4} fill={p.steel} />
      </G>
      {roundPlate(p, 37, 12, 8)}
    </>
  ),
  leg_machine: (p) => (
    <>
      <Rect x={16} y={28} width={3.6} height={14} fill={p.post} />
      <Rect x={5} y={41} width={27} height={3.4} rx={1.2} fill={p.rubber} />
      <G transform="rotate(-12 11 15)">
        <Rect x={7} y={4} width={7} height={22} rx={3} fill={p.pad} />
      </G>
      <Rect x={10} y={23} width={21} height={6.6} rx={3} fill={p.pad} />
      <Line x1={30} y1={28} x2={39} y2={37} stroke={art.steelLow} strokeWidth={3.6} strokeLinecap="round" />
      <Line x1={30} y1={27.2} x2={39} y2={36.2} stroke={art.steelHigh} strokeWidth={1.4} strokeLinecap="round" />
      <Circle cx={30} cy={28} r={3} fill={p.steel} />
      <Circle cx={39.5} cy={36.5} r={5.4} fill={p.face} />
      <Circle cx={39.5} cy={36.5} r={1.8} fill={p.color} />
    </>
  ),
  pull_up_bar: (p) => (
    <>
      <Rect x={8} y={9} width={3.8} height={33} fill={p.post} />
      <Rect x={36.2} y={9} width={3.8} height={33} fill={p.post} />
      <Rect x={3} y={41} width={14} height={3.6} rx={1.4} fill={p.rubber} />
      <Rect x={31} y={41} width={14} height={3.6} rx={1.4} fill={p.rubber} />
      <Path d="M10 20 L18 11 M38 20 L30 11" stroke={art.steelLow} strokeWidth={2} />
      <Rect x={3} y={7} width={42} height={4.2} rx={2.1} fill={p.steel} />
      {both(
        <>
          <Rect x={13.5} y={6.4} width={8} height={5.4} rx={2.4} fill={p.color} />
          <Rect x={14} y={6.9} width={7} height={1.3} rx={0.6} fill={art.shine} fillOpacity={0.45} />
        </>,
      )}
    </>
  ),
  dip_bars: (p) => (
    <>
      <G opacity={0.7}>
        <Rect x={22} y={11} width={3} height={22} fill={p.post} />
        <Rect x={39} y={11} width={3} height={22} fill={p.post} />
        <Rect x={18} y={9} width={27} height={3.8} rx={1.9} fill={p.steel} />
        <Rect x={18} y={8.6} width={10} height={4.6} rx={2.2} fill={p.color} />
      </G>
      <Path d="M9 40 L23.5 32 M27 40 L40.5 32" stroke={art.steelLow} strokeWidth={2.4} />
      <Rect x={7} y={20} width={3.8} height={22} fill={p.post} />
      <Rect x={25} y={20} width={3.8} height={22} fill={p.post} />
      <Rect x={3} y={18} width={30} height={4.6} rx={2.3} fill={p.steel} />
      <Rect x={3} y={17.6} width={11} height={5.4} rx={2.6} fill={p.color} />
      <Rect x={4.5} y={18.2} width={8} height={1.3} rx={0.6} fill={art.shine} fillOpacity={0.45} />
      <Rect x={4} y={41} width={28} height={3.4} rx={1.4} fill={p.rubber} />
    </>
  ),
  mat: (p) => (
    <>
      <Ellipse cx={25} cy={40} rx={20} ry={2.6} fill={art.dark} />
      <Path d="M14 38.5 H45 L42 33.5 H18 Z" fill={p.pad} />
      <Path d="M14 38.5 H45 V40.3 H14 Z" fill={art.dark} fillOpacity={0.45} />
      <Path d="M14 14 H27 A12.5 12.5 0 0 1 27 39 H14 Z" fill={p.pad} />
      <Circle cx={14} cy={26.5} r={12.5} fill={p.face} />
      <Path
        d="M14 38 A11.5 11.5 0 1 1 25 27 A9 9 0 1 1 14 18.5 A7 7 0 1 1 8 27 A5 5 0 1 0 14 22"
        fill="none"
        stroke={p.color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
    </>
  ),
  ball: (p) => (
    <>
      <Ellipse cx={24} cy={42} rx={13} ry={2.4} fill={art.dark} />
      <Circle cx={24} cy={23.5} r={18} fill={p.face} />
      <Path d="M10.5 11.5 C19 18 19 29 10.5 35.5 M37.5 11.5 C29 18 29 29 37.5 35.5" fill="none" stroke={p.color} strokeWidth={2.4} />
      <Path d="M24 5.5 V41.5" stroke={art.dark} strokeOpacity={0.6} strokeWidth={1.2} />
      <Ellipse cx={17.5} cy={13} rx={5.5} ry={3} fill={art.shine} fillOpacity={0.28} transform="rotate(-32 17.5 13)" />
    </>
  ),
  machine: (p) => (
    <>
      <Rect x={33} y={4} width={3.6} height={38} fill={p.post} />
      <Rect x={5} y={41} width={36} height={3.4} rx={1.2} fill={p.rubber} />
      <Rect x={13} y={30} width={3.6} height={12} fill={p.post} />
      <Rect x={5} y={8} width={6.6} height={22} rx={3} fill={p.pad} />
      <Rect x={5} y={26} width={19} height={6.4} rx={3} fill={p.pad} />
      <Path d="M35 7 L24 11 V19" fill="none" stroke={art.steelLow} strokeWidth={3.4} strokeLinejoin="round" strokeLinecap="round" />
      <Path d="M35 6.3 L23.6 10.4" stroke={art.steelHigh} strokeWidth={1.3} strokeLinecap="round" />
      <Rect x={17} y={18} width={12} height={4.4} rx={2.2} fill={p.color} />
      {[22, 26.4, 30.8, 35.2].map((y, i) => (
        <Rect key={y} x={30} y={y} width={13} height={3.7} rx={0.7} fill={i === 0 ? p.color : p.bronze} />
      ))}
    </>
  ),
  smith: (p) => (
    <>
      {both(
        <>
          <Rect x={11} y={4} width={3.4} height={38} fill={p.post} />
          <Rect x={6} y={41} width={13} height={3.4} rx={1.2} fill={p.rubber} />
        </>,
      )}
      <Rect x={10} y={3} width={28} height={3.6} rx={1.2} fill={p.steel} />
      <Rect x={0} y={22.6} width={48} height={2.8} fill={p.steel} />
      {both(
        <>
          <Rect x={3} y={11} width={5} height={26} rx={1.9} fill={p.rubber} />
          <Rect x={4.8} y={11.4} width={1.5} height={25.2} fill={p.color} />
          <Rect x={10.4} y={20.4} width={4.6} height={7.2} rx={1} fill={p.bronze} />
        </>,
      )}
    </>
  ),
  kettlebell: (p) => (
    <>
      <Ellipse cx={24} cy={43} rx={13} ry={2.4} fill={art.dark} />
      <Path d="M15.5 21 L17 9.5 Q17.6 5.5 21.6 5.5 H26.4 Q30.4 5.5 31 9.5 L32.5 21" fill="none" stroke={art.steelLow} strokeWidth={4.6} />
      <Path d="M17 9.5 Q17.6 5.2 21.6 5 H26.4 Q30.4 5.2 31 9.5" fill="none" stroke={art.steelHigh} strokeWidth={1.7} />
      <Circle cx={24} cy={29} r={14} fill={p.face} />
      <Circle cx={24} cy={29} r={8} fill="none" stroke={p.color} strokeWidth={2} />
      <Ellipse cx={18} cy={20.5} rx={4.6} ry={2.4} fill={art.shine} fillOpacity={0.28} transform="rotate(-32 18 20.5)" />
    </>
  ),
  ab_wheel: (p) => (
    <>
      <Ellipse cx={24} cy={42} rx={13} ry={2.2} fill={art.dark} />
      <Rect x={2} y={21.8} width={44} height={4.4} rx={2.2} fill={p.steel} />
      {both(<Rect x={1} y={20.6} width={11} height={6.8} rx={3.2} fill={p.color} />)}
      <Circle cx={24} cy={24} r={17} fill={p.face} />
      <Circle cx={24} cy={24} r={11.5} fill="none" stroke={p.color} strokeWidth={2} />
      <Circle cx={24} cy={24} r={4} fill={p.steel} />
    </>
  ),
  treadmill: (p) => (
    <>
      <Line x1={33} y1={36} x2={38} y2={9} stroke={art.steelLow} strokeWidth={4} strokeLinecap="round" />
      <Line x1={32.4} y1={36} x2={37.4} y2={9} stroke={art.steelHigh} strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={37} y1={17} x2={24} y2={19} stroke={art.steelLow} strokeWidth={3} strokeLinecap="round" />
      <Line x1={27} y1={18.5} x2={22.5} y2={19.2} stroke={p.color} strokeWidth={3.6} strokeLinecap="round" />
      <G transform="rotate(-24 37 8)">
        <Rect x={31} y={4.5} width={12} height={7} rx={1.6} fill={p.rubber} />
        <Rect x={33} y={6.3} width={8} height={3} rx={0.8} fill={p.color} />
      </G>
      <Rect x={2} y={35} width={43} height={7} rx={3.5} fill={p.rubber} />
      <Rect x={5} y={35} width={33} height={1.8} rx={0.9} fill={p.color} />
      <Circle cx={6} cy={38.7} r={1.8} fill={p.steel} />
      <Circle cx={41} cy={38.7} r={1.8} fill={p.steel} />
    </>
  ),
  bike: (p) => (
    <>
      <Rect x={5} y={42} width={12} height={3} rx={1.2} fill={p.rubber} />
      <Rect x={30} y={42} width={13} height={3} rx={1.2} fill={p.rubber} />
      <Path d="M11 42 L22 32 L15 13 M22 32 L35 28 M36 42 L35 28 L32 9" fill="none" stroke={art.steelLow} strokeWidth={3.6} strokeLinejoin="round" strokeLinecap="round" />
      <Path d="M21.4 31.4 L14.6 13 M34.4 28 L31.4 9" fill="none" stroke={art.steelHigh} strokeWidth={1.3} strokeLinecap="round" />
      <Circle cx={34.5} cy={29} r={10} fill={p.face} />
      <Circle cx={34.5} cy={29} r={7.2} fill="none" stroke={p.color} strokeWidth={1.7} />
      <Circle cx={34.5} cy={29} r={2.4} fill={p.steel} />
      <Circle cx={21.5} cy={32} r={4} fill={p.bronze} />
      <Line x1={21.5} y1={32} x2={18} y2={38} stroke={art.steelHigh} strokeWidth={1.8} strokeLinecap="round" />
      <Rect x={7} y={9.6} width={15} height={4.6} rx={2.3} fill={p.pad} />
      <Path d="M32 9 L38 7 V12" fill="none" stroke={p.color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
    </>
  ),
};

/** The equipment on its tile. The exercise's name is always beside it. */
export function EquipmentIcon({ exerciseId, size = 52 }: { exerciseId: string; size?: number }) {
  return <EquipmentPicture equipment={equipmentOf(exerciseId) ?? "dumbbell"} muscle={exerciseById(exerciseId).muscleGroup} size={size} />;
}

export function EquipmentPicture({ equipment, muscle, size }: { equipment: Equipment; muscle: MuscleGroup; size: number }) {
  // Browsers share gradient names across the whole page, so each drawing needs its own.
  const id = `e${useId().replace(/\W/g, "")}`;
  const color = darkMuscles[muscle];
  const paint = (name: string) => `url(#${id}${name})`;
  const stops = (list: readonly string[]) => list.map((c, i) => <Stop key={i} offset={i / (list.length - 1)} stopColor={c} />);
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size * 0.27, overflow: "hidden" }}>
      <Svg width={size} height={size} viewBox="0 0 56 56">
        <Defs>
          <RadialGradient id={`${id}tile`} cx="50%" cy="18%" r="85%">
            {stops(art.tile)}
          </RadialGradient>
          <LinearGradient id={`${id}steel`} x1="0" y1="0" x2="0" y2="1">
            {stops(art.steel)}
          </LinearGradient>
          <LinearGradient id={`${id}post`} x1="0" y1="0" x2="1" y2="0">
            {stops(art.steel)}
          </LinearGradient>
          <LinearGradient id={`${id}rubber`} x1="0" y1="0" x2="0.35" y2="1">
            {stops(art.rubber)}
          </LinearGradient>
          <LinearGradient id={`${id}bronze`} x1="0" y1="0" x2="0.3" y2="1">
            {stops(art.bronze)}
          </LinearGradient>
          <RadialGradient id={`${id}face`} cx="35%" cy="28%" r="80%">
            {stops(art.rubber)}
          </RadialGradient>
          <LinearGradient id={`${id}pad`} x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor={color} />
            <Stop offset="1" stopColor={darker(color)} />
          </LinearGradient>
        </Defs>
        <Rect width={56} height={56} fill={paint("tile")} />
        <G transform="translate(4 4)">
          {DRAW[equipment]({
            steel: paint("steel"),
            post: paint("post"),
            rubber: paint("rubber"),
            bronze: paint("bronze"),
            face: paint("face"),
            pad: paint("pad"),
            color,
          })}
        </G>
      </Svg>
    </View>
  );
}
