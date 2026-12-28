/**
 * Drawings for plans: the upload picture, and the figure on a ready-made week's
 * poster. Our own, all SVG.
 */
import { useIsFocused } from "expo-router";
import { useId } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Stop } from "react-native-svg";
import { useReducedMotion } from "../lib/platform";
import { colors, equipmentArt as art } from "../theme";
import { DemoStage, FLOOR, useProgress } from "./ExerciseDemo";

const stops = (list: readonly string[]) => list.map((c, i) => <Stop key={i} offset={i / (list.length - 1)} stopColor={c} />);

/** One page with a barbell on it, and an arrow that lifts when pointed at or when a file is held over the page. */
export function UploadArt({ size, over }: { size: number; over: boolean }) {
  const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <Svg width="100%" height="100%" viewBox="0 0 96 96">
        <Path d="M 20 14 q 0 -6 6 -6 h 28 l 18 18 v 54 q 0 6 -6 6 h -40 q -6 0 -6 -6 z" fill={colors.cardRaised} />
        <Path d="M 54 8 v 12 q 0 6 6 6 h 12 M 20 14 q 0 -6 6 -6 h 28 l 18 18 v 54 q 0 6 -6 6 h -40 q -6 0 -6 -6 z" {...line} stroke={colors.textMuted} strokeWidth={2.5} />
        <Path d="M 31 41 h 30 M 36 34 v 14 M 56 34 v 14 M 31 37.5 v 7 M 61 37.5 v 7" {...line} stroke={colors.accent} strokeWidth={3.5} />
        <Path d="M 32 60 h 22 M 32 70 h 14" {...line} stroke={colors.textMuted} strokeWidth={3} />
        <G transform={`translate(72 ${over ? 68 : 72})`}>
          <Circle r={17} fill={colors.card} />
          <Circle r={14} fill={colors.accent} />
          <Path d="M 0 6 v -12 M -5 -1.5 l 5 -5 l 5 5" {...line} stroke={colors.onAccent} strokeWidth={2.8} />
        </G>
      </Svg>
    </View>
  );
}

/** A ready-made plan's exercise. It's still until pointed at, so the board stays calm. */
export function PlanFigure({ exerciseId, height, over }: { exerciseId: string; height: number; over: boolean }) {
  const id = `f${useId().replace(/\W/g, "")}`;
  return (
    <View aria-hidden style={{ height }}>
      <Svg width="100%" height="100%" viewBox="0 -24 200 172">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
            {stops(art.rubber)}
          </LinearGradient>
        </Defs>
        <Ellipse cx={100} cy={FLOOR} rx={92} ry={6} fill={art.padShine} opacity={0.3} />
        <Figure key={String(over)} exerciseId={exerciseId} moving={over} paint={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Part of the way through the lift, which says more than standing still. */
const RESTING = 0.6;

/** On its own, so only the figure is drawn again as it moves. */
function Figure({ exerciseId, moving, paint }: { exerciseId: string; moving: boolean; paint: string }) {
  const calm = useReducedMotion();
  const t = useProgress(useIsFocused() && moving && calm === false, 2);
  return <DemoStage exerciseId={exerciseId} t={moving ? t : RESTING} calm={false} paint={paint} />;
}
