/**
 * The pictures for reading a meal, a body report, a machine or a spoken routine.
 * Our own drawings, all SVG, in the same steel, rubber and bronze as the gym. Dark in both themes.
 */
import { useEffect, useId, useRef } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useReducedMotion } from "../lib/platform";
import type { Topic } from "../lib/scan";
import { equipmentArt as art, scene, themedStyles } from "../theme";

const stops = (list: readonly string[]) => list.map((c, i) => <Stop key={i} offset={i / (list.length - 1)} stopColor={c} />);
const round = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
type Paint = (name: "steel" | "rubber" | "bronze" | "ivory" | "well") => string;

/** A steel thali: rice, roti and three bowls. */
function Thali({ p }: { p: Paint }) {
  const bowl = (x: number, y: number, r: number, fill: string) => (
    <G>
      <Circle cx={x} cy={y + 1.5} r={r + 1} fill={art.dark} opacity={0.35} />
      <Circle cx={x} cy={y} r={r} fill={p("steel")} />
      <Circle cx={x} cy={y} r={r - 3} fill={fill} />
      <Path d={`M ${x - r + 6} ${y - 3} a ${r - 6} ${r - 6} 0 0 1 ${r - 7} -${r - 8}`} {...round} stroke={art.shine} strokeWidth={1.4} opacity={0.45} />
    </G>
  );
  return (
    <G>
      <Ellipse cx={100} cy={80} rx={66} ry={64} fill={art.dark} opacity={0.5} />
      <Circle cx={100} cy={75} r={64} fill={p("steel")} />
      <Circle cx={100} cy={75} r={58} fill={p("well")} />
      <Circle cx={100} cy={75} r={58} {...round} stroke={art.steelHigh} strokeWidth={0.8} opacity={0.5} />
      {bowl(69, 48, 17, p("bronze"))}
      {bowl(105, 35, 17, art.leather[1])}
      {bowl(137, 56, 17, art.skin)}
      {/* Rice */}
      <Path d="M 50 86 q 4 -20 24 -19 q 22 1 23 20 q -2 18 -24 18 q -22 -1 -23 -19 z" fill={p("ivory")} />
      {[[60, 82], [67, 76], [76, 74], [84, 80], [72, 86], [62, 92], [82, 91], [74, 97], [90, 87]].map(([x, y], i) => (
        <Line key={i} x1={x} y1={y} x2={x! + 3} y2={y! + (i % 2 ? 1.6 : -1.6)} stroke={art.bronze[1]} strokeWidth={1.1} strokeLinecap="round" opacity={0.6} />
      ))}
      {/* Two rotis, one folded over the other */}
      <Circle cx={121} cy={95} r={24} fill={art.bronze[0]} />
      <Path d="M 99 104 a 24 24 0 0 1 44 -19 z" fill={art.skin} />
      {[[112, 107, 3], [126, 110, 2.4], [135, 99, 2], [113, 93, 2], [124, 86, 2.4]].map(([x, y, r], i) => (
        <Circle key={i} cx={x} cy={y} r={r} fill={art.leather[1]} opacity={0.65} />
      ))}
    </G>
  );
}

/** A printed report: a body, a ring and bars, with a tape measure across the corner. */
function Report({ p }: { p: Paint }) {
  return (
    <G>
      <G transform="rotate(-5 100 75)">
        <Rect x={51} y={11} width={100} height={132} rx={7} fill={art.dark} opacity={0.5} />
        <Rect x={49} y={8} width={100} height={132} rx={7} fill={p("ivory")} />
        <Rect x={59} y={18} width={42} height={5} rx={2.5} fill={art.leather[2]} />
        <Rect x={59} y={27} width={26} height={3} rx={1.5} fill={art.leather[0]} opacity={0.7} />
        {/* The body */}
        <Circle cx={77} cy={46} r={7} fill={art.leather[1]} />
        <Path d="M 65 58 q 12 -6 24 0 l 4 25 l -5 1.5 l -3.5 -17 l -1 15 l 2 32 h -7 l -1.5 -26 l -1.5 26 h -7 l 2 -32 l -1 -15 l -3.5 17 l -5 -1.5 z" fill={art.leather[1]} />
        {/* The ring and bars */}
        <Circle cx={122} cy={54} r={14} {...round} stroke={art.leather[0]} strokeWidth={5} opacity={0.35} />
        <Path d="M 122 40 a 14 14 0 1 1 -13.3 9.7" {...round} stroke={art.leather[2]} strokeWidth={5} />
        {[28, 20, 33].map((w, i) => (
          <G key={i}>
            <Rect x={104} y={80 + i * 12} width={36} height={5} rx={2.5} fill={art.leather[0]} opacity={0.3} />
            <Rect x={104} y={80 + i * 12} width={w} height={5} rx={2.5} fill={i === 1 ? art.leather[0] : art.leather[2]} />
          </G>
        ))}
        <Path d="M 59 127 h 78" {...round} stroke={art.leather[0]} strokeWidth={2.5} opacity={0.4} />
      </G>
      {/* The tape measure */}
      <Path d="M 104 142 q 32 -2 44 -14" {...round} stroke={art.dark} strokeWidth={13} opacity={0.4} strokeLinecap="butt" />
      <Path d="M 100 139 q 34 0 48 -14" {...round} stroke={p("bronze")} strokeWidth={11} strokeLinecap="butt" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Line key={i} x1={106 + i * 7.4} y1={133.5 - i * i * 0.42} x2={107.3 + i * 7.6} y2={(i % 2 ? 137 : 139.5) - i * i * 0.42} stroke={art.leather[2]} strokeWidth={1.4} />
      ))}
      <Circle cx={154} cy={118} r={17} fill={p("rubber")} />
      <Circle cx={154} cy={118} r={11} fill={p("bronze")} />
      <Circle cx={154} cy={118} r={3.5} fill={art.dark} />
    </G>
  );
}

/** A lat pulldown inside a camera's corners. */
function Machine({ p }: { p: Paint }) {
  return (
    <G>
      <Ellipse cx={100} cy={132} rx={62} ry={6} fill={art.padShine} opacity={0.35} />
      {/* The frame and its weights */}
      <Rect x={122} y={18} width={7} height={112} rx={2} fill={p("rubber")} />
      <Rect x={151} y={18} width={7} height={112} rx={2} fill={p("rubber")} />
      <Rect x={62} y={14} width={98} height={8} rx={4} fill={p("rubber")} />
      <Rect x={72} y={124} width={90} height={8} rx={3} fill={p("rubber")} />
      <Line x1={140} y1={22} x2={140} y2={72} stroke={art.steelHigh} strokeWidth={1.4} />
      {Array.from({ length: 7 }, (_, i) => (
        <Rect key={i} x={130} y={71 + i * 7.4} width={20} height={6} rx={1.5} fill={i < 3 ? p("ivory") : p("steel")} opacity={i < 3 ? 1 : 0.75} />
      ))}
      <Circle cx={153} cy={90} r={2.6} fill={p("bronze")} />
      {/* The cable, pulley and bar */}
      <Circle cx={76} cy={24} r={6} fill={p("steel")} />
      <Circle cx={76} cy={24} r={2} fill={art.dark} />
      <Line x1={76} y1={30} x2={76} y2={49} stroke={art.steelHigh} strokeWidth={1.4} />
      <Path d="M 45 59 l 7 -9 h 48 l 7 9" {...round} stroke={art.steelHigh} strokeWidth={4} />
      <Path d="M 45 59 l 5 -6.4 M 107 59 l -5 -6.4" {...round} stroke={p("bronze")} strokeWidth={5.5} />
      {/* The seat and knee pads */}
      <Rect x={73} y={106} width={7} height={20} fill={p("rubber")} />
      <Rect x={56} y={99} width={42} height={9} rx={4} fill={p("bronze")} />
      <Rect x={96} y={84} width={28} height={4} rx={2} fill={p("steel")} />
      <Rect x={84} y={79} width={14} height={12} rx={6} fill={p("bronze")} />
      {/* The camera */}
      <Path d="M 28 26 v -14 q 0 -6 6 -6 h 14 M 152 6 h 14 q 6 0 6 6 v 14 M 172 122 v 14 q 0 6 -6 6 h -14 M 48 142 h -14 q -6 0 -6 -6 v -14" {...round} stroke={scene.ball} strokeWidth={3} />
    </G>
  );
}

/** A voice that becomes a list. */
function SpokenList({ p }: { p: Paint }) {
  const wave = [8, 18, 30, 44, 26, 38, 20, 32, 14, 7];
  return (
    <G>
      <Rect x={88} y={33} width={84} height={104} rx={9} fill={art.dark} opacity={0.5} />
      <Rect x={86} y={30} width={84} height={104} rx={9} fill={p("ivory")} />
      <Rect x={96} y={41} width={36} height={6} rx={3} fill={art.leather[2]} />
      {[0, 1, 2].map((i) => (
        <G key={i} transform={`translate(0 ${i * 24})`}>
          <Path d="M 98 65 h 14 M 100.500 60 v 10 M 109.500 60 v 10" {...round} stroke={art.leather[1]} strokeWidth={3} />
          <Rect x={120} y={60} width={[38, 28, 34][i]} height={4} rx={2} fill={art.leather[1]} />
          <Rect x={120} y={67} width={[20, 24, 16][i]} height={3} rx={1.5} fill={art.leather[0]} opacity={0.6} />
        </G>
      ))}
      <Path d="M 34 14 h 74 q 12 0 12 12 v 32 q 0 12 -12 12 h -50 l -14 14 v -14 h -10 q -12 0 -12 -12 v -32 q 0 -12 12 -12 z" fill={p("rubber")} stroke={art.steelLow} strokeWidth={1} />
      {wave.map((h, i) => (
        <Rect key={i} x={36 + i * 7.6} y={42 - h / 2} width={3.6} height={h} rx={1.8} fill={i % 3 === 0 ? art.bronze[0] : scene.ball} />
      ))}
    </G>
  );
}

const DRAW = { meal: Thali, report: Report, machine: Machine, routine: SpokenList } as const;

/** @param reading moves a light down the picture while Inko works */
export function ScanArt({ topic, height, over = false, reading = false }: { topic: Topic; height: number; over?: boolean; reading?: boolean }) {
  const id = `f${useId().replace(/\W/g, "")}`;
  const p: Paint = (name) => `url(#${id}${name})`;
  const Draw = DRAW[topic];
  return (
    <View aria-hidden style={{ height, overflow: "hidden" }}>
      <Svg width="100%" height="100%" viewBox="0 -8 200 166">
        <Defs>
          <LinearGradient id={`${id}steel`} x1="0" y1="0" x2="0.7" y2="1">{stops(art.steel)}</LinearGradient>
          <LinearGradient id={`${id}rubber`} x1="0" y1="0" x2="0.35" y2="1">{stops(art.rubber)}</LinearGradient>
          <LinearGradient id={`${id}bronze`} x1="0" y1="0" x2="0.6" y2="1">{stops(art.bronze)}</LinearGradient>
          <LinearGradient id={`${id}ivory`} x1="0" y1="0" x2="0.4" y2="1">{stops([art.shoe, scene.ball, art.skin])}</LinearGradient>
          <RadialGradient id={`${id}well`} cx="42%" cy="36%" r="75%">{stops([art.steel[1], art.steelLow, art.iron[2]])}</RadialGradient>
          <RadialGradient id={`${id}light`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={art.padShine} stopOpacity={over ? 0.75 : 0.45} />
            <Stop offset="1" stopColor={art.padShine} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={100} cy={75} rx={99} ry={82} fill={`url(#${id}light)`} />
        <G transform={over ? "translate(-4 -3) scale(1.04)" : undefined}>
          <Draw p={p} />
        </G>
      </Svg>
      {reading ? <Beam height={height} /> : null}
    </View>
  );
}

function Beam({ height }: { height: number }) {
  const calm = useReducedMotion();
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (calm !== false) return;
    const step = (toValue: number) => Animated.timing(y, { toValue, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [calm, y]);
  return <Animated.View style={[s.beam, { transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [height * 0.1, height * 0.88] }) }] }]} />;
}

const s = themedStyles(() => ({
  beam: { position: "absolute", top: 0, left: "12%", right: "12%", height: 3, borderRadius: 2, backgroundColor: scene.ball, boxShadow: `0 0 18px 4px ${art.padShine}` },
}));
