/** The pictures on the Me board: this week as a barbell, and an exercise being done. Dark in both themes. */
import { useIsFocused, useRouter } from "expo-router";
import { useId, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { exerciseById } from "../lib/exercises";
import { loadingMs, plateOut } from "../lib/barMotion";
import { useReducedMotion } from "../lib/platform";
import { equipmentArt as art, scene, space, themedStyles } from "../theme";
import { DemoStage, FLOOR, useProgress } from "./ExerciseDemo";
import { Text } from "./Text";
import { useDrawIn } from "./useDrawIn";

const stops = (list: readonly string[]) => list.map((c, i) => <Stop key={i} offset={i / (list.length - 1)} stopColor={c} />);
/** Chalk on the rubber. Always the same, so the picture doesn't change as it's drawn again. */
const CHALK = Array.from({ length: 60 }, (_, i) => ({ x: (i * 137.5) % 400, y: 144 + ((i * 61.8) % 56), r: 0.4 + (i % 4) * 0.25 }));

/** Where the plates start, how far apart they are, and the bar's height in the picture. */
const INSIDE = 92;
const STEP = 14;
const BAR_Y = 86;

/** A plate from its edge. Those further out are smaller, like on a real bar. */
function Plate({ at, flip, day, id, out }: { at: number; flip: 1 | -1; day: "done" | "next" | "later"; id: string; /** How far it still has to slide in, 1 to 0. */ out: number }) {
  const r = 50 - at * 4;
  const x = 200 + flip * (INSIDE + at * STEP) - (flip < 0 ? STEP - 2 : 0);
  const box = { x, y: BAR_Y - r, width: STEP - 2, height: r * 2, rx: 4 };
  if (day !== "done") {
    const next = day === "next";
    return <Rect {...box} fill={art.shine} fillOpacity={next ? 0.14 : 0} stroke={art.shine} strokeWidth={next ? 1.8 : 1} strokeOpacity={next ? 1 : 0.3} />;
  }
  return (
    <G x={flip * out * 60} opacity={1 - out}>
      <Rect {...box} fill={`url(#${id}ivory)`} />
      <Rect x={x + 2} y={BAR_Y - r + 6} width={1.6} height={r * 2 - 12} rx={0.8} fill={art.shine} opacity={0.35} />
    </G>
  );
}

/**
 * This week as a barbell: an ivory plate on each side for every day trained, a
 * white outline for the next one, and faint ones for the days after it. It's empty again each Monday.
 * The plates slide on when it's first seen, like on Home's bar.
 */
export function WeekBar({ done, goal, width, height }: { done: number; goal: number; width: number; height: number }) {
  const id = `f${useId().replace(/\W/g, "")}`;
  const plates = Array.from({ length: Math.min(7, Math.max(done, goal)) }, (_, i) => i);
  const ms = Math.max(1, loadingMs(done));
  const { ref, t } = useDrawIn(String(done), ms);
  // A little longer than the plates, so there's always bar to see at the ends.
  const end = INSIDE + plates.length * STEP + 12;
  // A tall picture gets more wall above and more floor below, so no plate is cut off.
  const more = Math.max(0, (400 * height) / Math.max(1, width) - 200);
  const up = more * 0.55;
  const bottom = 200 + more - up;
  const all = { y: -up, width: 400, height: 200 + more };
  return (
    <View ref={ref} aria-hidden style={{ height }}>
      <Svg width="100%" height="100%" viewBox={`0 ${-up} 400 ${200 + more}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={`${id}floor`} x1="0" y1="0" x2="0" y2="1">
            {stops([art.slab[2], art.slab[1], art.floorLine])}
          </LinearGradient>
          <RadialGradient id={`${id}light`} cx="50%" cy="36%" r="62%">
            <Stop offset="0" stopColor={art.padShine} stopOpacity={0.5} />
            <Stop offset="1" stopColor={art.padShine} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={`${id}ivory`} x1="0" y1="0" x2="0" y2="1">
            {stops([scene.shine, scene.ball, scene.shade])}
          </LinearGradient>
          <LinearGradient id={`${id}steel`} x1="0" y1="0" x2="0" y2="1">
            {stops(art.steel)}
          </LinearGradient>
          <LinearGradient id={`${id}post`} x1="0" y1="0" x2="1" y2="0">
            {stops(art.black)}
          </LinearGradient>
        </Defs>
        <Rect {...all} fill={`url(#${id}floor)`} />
        {/* Rubber tiles, closer together further away. */}
        {[142, 156, 176, 204, 240, 286].filter((y) => y < bottom).map((y) => (
          <Line key={y} x1={0} y1={y} x2={400} y2={y} stroke={art.dark} strokeWidth={y / 100} />
        ))}
        {[-3, -2, -1, 0, 1, 2, 3].map((n) => (
          <Line key={n} x1={200 + n * 62} y1={142} x2={200 + n * (62 + ((bottom - 142) * 50) / 58)} y2={bottom} stroke={art.dark} strokeWidth={1.5} />
        ))}
        <Rect {...all} fill={`url(#${id}light)`} />
        {CHALK.map((c, i) => (
          <Circle key={i} cx={c.x} cy={c.y} r={c.r} fill={art.shoe} opacity={0.12 + (i % 3) * 0.08} />
        ))}
        <Ellipse cx={200} cy={172} rx={end} ry={7} fill={art.dark} opacity={0.6} />
        {/* The rack it rests on. */}
        {[138, 262].map((x) => (
          <G key={x}>
            <Rect x={x - 5} y={58} width={10} height={114} rx={2} fill={`url(#${id}post)`} />
            <Rect x={x - 15} y={168} width={30} height={6} rx={2} fill={art.black[1]} />
            <Rect x={x - 8} y={BAR_Y + 3} width={16} height={6} rx={2} fill={art.bronze[1]} />
          </G>
        ))}
        <Rect x={200 - end} y={BAR_Y - 3.5} width={end * 2} height={7} rx={3} fill={`url(#${id}steel)`} />
        {([-1, 1] as const).map((flip) => (
          <G key={flip}>
            <Rect x={200 + flip * (INSIDE - 5) - 3} y={BAR_Y - 9} width={6} height={18} rx={2} fill={`url(#${id}steel)`} />
            {plates.map((at) => (
              <Plate key={at} at={at} flip={flip} day={at < done ? "done" : at === done ? "next" : "later"} id={id} out={plateOut(t * ms, at)} />
            ))}
          </G>
        ))}
      </Svg>
    </View>
  );
}

/** An exercise as a picture on the board. It does two repetitions, and again when pointed at. Tap for its page. */
export function ExercisePin({ exerciseId, caption, height }: { exerciseId: string; caption: string; height: number }) {
  const id = `p${useId().replace(/\W/g, "")}`;
  const router = useRouter();
  const [plays, setPlays] = useState(0);
  const name = exerciseById(exerciseId).name;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${name}. ${caption}`}
      onHoverIn={() => setPlays((n) => n + 1)}
      onPress={() => router.push(`/exercise/${exerciseId}`)}
      style={({ pressed }) => [s.tile, { height }, pressed && { opacity: 0.85 }]}
    >
      <View aria-hidden style={{ flex: 1 }}>
        <Svg width="100%" height="100%" viewBox="0 -24 200 172">
          <Defs>
            <LinearGradient id={`${id}rubber`} x1="0" y1="0" x2="0.35" y2="1">
              {stops(art.rubber)}
            </LinearGradient>
          </Defs>
          <Ellipse cx={100} cy={FLOOR} rx={92} ry={6} fill={art.padShine} opacity={0.3} />
          <Moving key={plays} exerciseId={exerciseId} paint={`url(#${id}rubber)`} />
        </Svg>
      </View>
      <View>
        <Text style={s.name}>{name}</Text>
        <Text style={s.caption}>{caption}</Text>
      </View>
    </Pressable>
  );
}

/** On its own, so only the figure is drawn again as it moves. */
function Moving({ exerciseId, paint }: { exerciseId: string; paint: string }) {
  const calm = useReducedMotion();
  const t = useProgress(useIsFocused() && calm === false, 2);
  return <DemoStage exerciseId={exerciseId} t={t} calm={calm === true} paint={paint} />;
}

const s = themedStyles(() => ({
  tile: { padding: space.lg, gap: space.sm },
  name: { color: scene.text, fontSize: 16, fontWeight: "700" },
  caption: { color: scene.muted, fontSize: 13 },
}));
