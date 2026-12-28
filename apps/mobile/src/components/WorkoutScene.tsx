/**
 * The exercise being done, large, at the top of the workout in the phone app.
 * The figure does two repetitions and rests. Tapping it plays them again.
 */
import { useIsFocused } from "expo-router";
import { useId, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { equipmentOf } from "../lib/equipment";
import { exerciseById } from "../lib/exercises";
import { MOVES } from "../lib/moves";
import { useReducedMotion } from "../lib/platform";
import { colors, equipmentArt as art, isDark, radius, space, themedStyles } from "../theme";
import { Ring } from "./charts";
import { DemoStage, FLOOR, useProgress } from "./ExerciseDemo";
import { EquipmentIcon } from "./EquipmentIcon";

/** With many sets it shrinks to a strip. */
export const MIN_SCENE = 110;
const REPS = 2;
/** The part of the drawing with a figure in it, from above the head to below the feet. */
const TALL = 166;
const BOTTOM = FLOOR + 6;

interface Props {
  exerciseId: string;
  height: number;
  /** False until the space for it is known. */
  ready: boolean;
  /** Sets in the whole workout. */
  sets: { done: number; all: number };
}

export function WorkoutScene({ exerciseId, height, ready, sets }: Props) {
  const id = `w${useId().replace(/\W/g, "")}`;
  const [width, setWidth] = useState(0);
  const [plays, setPlays] = useState(0);
  const moves = !!MOVES[exerciseId];
  if (!moves && !equipmentOf(exerciseId)) return null;

  const scale = Math.min(height / TALL, width / 200) || 1;
  const view = { x: 100 - width / scale / 2, y: BOTTOM - height / scale, w: width / scale, h: height / scale };
  // In dark it fades into the page. In light it's a dark picture with round corners.
  const dark = isDark();
  const far = dark ? colors.bg : art.tile[2];
  return (
    <View style={[s.scene, !dark && s.framed, { height }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {ready && width > 0 ? (
        <Pressable
          disabled={!moves}
          accessibilityRole={moves ? "button" : "image"}
          accessibilityLabel={moves ? `Show how to do ${exerciseById(exerciseId).name} again` : exerciseById(exerciseId).name}
          onPress={() => setPlays(plays + 1)}
          style={StyleSheet.absoluteFill}
        >
          <Svg width={width} height={height} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}>
            <Defs>
              <RadialGradient id={`${id}light`} cx="50%" cy="42%" rx="56%" ry="58%">
                <Stop offset="0" stopColor={colors.spot} />
                <Stop offset="0.5" stopColor={colors.spotEdge} stopOpacity={dark ? 0.85 : 1} />
                <Stop offset="1" stopColor={far} stopOpacity={dark ? 0 : 1} />
              </RadialGradient>
              <RadialGradient id={`${id}pool`} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={art.padShine} stopOpacity={0.45} />
                <Stop offset="1" stopColor={art.padShine} stopOpacity={0} />
              </RadialGradient>
              <LinearGradient id={`${id}ground`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={art.steelLow} stopOpacity={0} />
                <Stop offset="0.5" stopColor={art.steelLow} />
                <Stop offset="1" stopColor={art.steelLow} stopOpacity={0} />
              </LinearGradient>
              <LinearGradient id={`${id}rubber`} x1="0" y1="0" x2="0.35" y2="1">
                {art.rubber.map((c, i) => (
                  <Stop key={c} offset={i / 2} stopColor={c} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect x={view.x} y={view.y} width={view.w} height={view.h} fill={`url(#${id}light)`} />
            <Ellipse cx={100} cy={FLOOR} rx={92} ry={6} fill={`url(#${id}pool)`} />
            {/* A level line has no height for a gradient to fill, so it's a thin box. */}
            <Rect x={view.x} y={FLOOR + 0.4} width={view.w} height={1.2} fill={`url(#${id}ground)`} />
            {moves ? <Moving key={plays} exerciseId={exerciseId} paint={`url(#${id}rubber)`} /> : null}
          </Svg>
          {moves ? null : (
            <View style={s.equipment}>
              <EquipmentIcon exerciseId={exerciseId} size={Math.min(150, height * 0.7)} />
            </View>
          )}
        </Pressable>
      ) : null}
      <View style={s.ring} pointerEvents="none" accessible accessibilityLabel={`${sets.done} of ${sets.all} sets done`}>
        <View style={s.ringBack}>
          <Ring value={sets.done} max={sets.all} size={52} stroke={5} label={`${sets.done}/${sets.all}`} />
        </View>
      </View>
    </View>
  );
}

/** On its own, so only the figure is drawn again as it moves. */
function Moving({ exerciseId, paint }: { exerciseId: string; paint: string }) {
  const calm = useReducedMotion();
  const t = useProgress(useIsFocused() && calm === false, REPS);
  return <DemoStage exerciseId={exerciseId} t={t} calm={calm === true} paint={paint} />;
}

const s = themedStyles(() => ({
  // To the edges of the page, past its padding.
  scene: { marginHorizontal: -space.lg, marginBottom: -space.sm, overflow: "hidden" },
  framed: { marginHorizontal: 0, marginBottom: 0, borderRadius: radius.lg },
  equipment: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", top: space.sm, right: space.lg },
  ringBack: { borderRadius: 26, backgroundColor: colors.bg },
}));
