/** The pictures on the Me board: a barbell on the gym floor, and exercises being done. Dark in both themes. */
import { useIsFocused, useRouter } from "expo-router";
import { useId, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import { exerciseById } from "../lib/exercises";
import { useReducedMotion } from "../lib/platform";
import { equipmentArt as art, radius, scene, space, themedStyles } from "../theme";
import { DemoStage, FLOOR, useProgress } from "./ExerciseDemo";
import { Text } from "./Text";

const stops = (list: readonly string[]) => list.map((c, i) => <Stop key={i} offset={i / (list.length - 1)} stopColor={c} />);
/** Chalk on the rubber. Always the same, so the picture doesn't change as it's drawn again. */
const CHALK = Array.from({ length: 90 }, (_, i) => ({ x: (i * 137.5) % 400, y: 74 + ((i * 61.8) % 126), r: 0.4 + (i % 4) * 0.25 }));

/** One plate, seen from the side at an angle: its thickness, then its face. */
function Plate({ x, r, thick, id }: { x: number; r: number; thick: number; id: string }) {
  const rx = r * 0.4;
  return (
    <G>
      <Ellipse cx={x + thick} cy={0} rx={rx} ry={r} fill={art.dark} />
      <Rect x={x} y={-r} width={thick} height={r * 2} fill={`url(#${id}edge)`} />
      <Ellipse cx={x} cy={0} rx={rx} ry={r} fill={`url(#${id}rubber)`} />
      <Ellipse cx={x} cy={0} rx={rx * 0.86} ry={r * 0.86} fill={art.black[2]} />
      <Ellipse cx={x} cy={0} rx={rx * 0.8} ry={r * 0.8} fill={`url(#${id}face)`} />
      <Ellipse cx={x} cy={0} rx={rx * 0.42} ry={r * 0.42} fill="none" stroke={art.bronze[0]} strokeWidth={r * 0.025} />
      <Ellipse cx={x} cy={0} rx={rx * 0.2} ry={r * 0.2} fill={`url(#${id}steel)`} />
    </G>
  );
}

/** A loaded barbell from close to the ground, running away from you. */
export function FloorScene({ height }: { height: number }) {
  const id = `f${useId().replace(/\W/g, "")}`;
  return (
    <View aria-hidden style={{ height }}>
      <Svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={`${id}floor`} x1="0" y1="0" x2="0" y2="1">
            {stops([art.slab[2], art.slab[1], art.floorLine])}
          </LinearGradient>
          <RadialGradient id={`${id}light`} cx="62%" cy="35%" r="60%">
            <Stop offset="0" stopColor={art.padShine} stopOpacity={0.5} />
            <Stop offset="1" stopColor={art.padShine} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={`${id}rubber`} x1="0" y1="0" x2="0.4" y2="1">
            {stops(art.rubber)}
          </LinearGradient>
          <LinearGradient id={`${id}face`} x1="0" y1="0" x2="0.5" y2="1">
            {stops(art.black)}
          </LinearGradient>
          <LinearGradient id={`${id}edge`} x1="0" y1="0" x2="0" y2="1">
            {stops([art.rubber[1], art.black[2], art.dark])}
          </LinearGradient>
          <LinearGradient id={`${id}steel`} x1="0" y1="0" x2="0" y2="1">
            {stops(art.steel)}
          </LinearGradient>
        </Defs>
        <Rect width={400} height={200} fill={`url(#${id}floor)`} />
        {/* Rubber tiles, closer together further away. */}
        {[70, 86, 112, 154].map((y) => (
          <Line key={y} x1={0} y1={y} x2={400} y2={y - 14} stroke={art.dark} strokeWidth={y / 60} />
        ))}
        {[-360, -200, -40, 120, 280, 440, 600].map((x) => (
          <Line key={x} x1={200 + (x - 120) * 0.36} y1={60} x2={x} y2={200} stroke={art.dark} strokeWidth={1.6} />
        ))}
        <Rect width={400} height={200} fill={`url(#${id}light)`} />
        {CHALK.map((c, i) => (
          <Circle key={i} cx={c.x} cy={c.y} r={c.r} fill={art.shoe} opacity={0.12 + (i % 3) * 0.08} />
        ))}
        <Ellipse cx={272} cy={184} rx={100} ry={13} fill={art.dark} opacity={0.75} />
        <Ellipse cx={92} cy={97} rx={46} ry={6} fill={art.dark} opacity={0.7} />
        {/* Drawn level, then turned. x grows away from you. */}
        <G transform="translate(288 112) scale(-1 1) rotate(-17)">
          <Plate x={204} r={42} thick={9} id={id} />
          <Plate x={192} r={42} thick={9} id={id} />
          <Polygon points="0,-6 192,-2.6 192,2.6 0,6" fill={`url(#${id}steel)`} />
          <Plate x={16} r={76} thick={17} id={id} />
          <Plate x={-6} r={76} thick={17} id={id} />
          <Rect x={-52} y={-8} width={46} height={16} fill={`url(#${id}steel)`} />
          <Ellipse cx={-52} cy={0} rx={3.4} ry={8} fill={art.steelHigh} />
        </G>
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
  tile: { borderRadius: radius.lg, overflow: "hidden", padding: space.lg, gap: space.sm, backgroundColor: art.tile[1] },
  name: { color: scene.text, fontSize: 16, fontWeight: "700" },
  caption: { color: scene.muted, fontSize: 13 },
}));
