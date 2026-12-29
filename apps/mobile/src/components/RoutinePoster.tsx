/**
 * A saved routine as a painted poster: its name in tall letters, and Inko's own
 * figure doing its first exercise. The paint is its main muscle's colour, or
 * bronze for the whole body. That day gets the same one in the calendar.
 */
import { useIsFocused } from "expo-router";
import { useId, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, Stop } from "react-native-svg";
import { exerciseById } from "../lib/exercises";
import { MOVES } from "../lib/moves";
import { useReducedMotion } from "../lib/platform";
import { routinePaint } from "../lib/plates";
import type { Routine } from "../lib/types";
import { enamel, equipmentArt as art, inkOn, plate, platePaint, radius, space, themedStyles } from "../theme";
import { DemoStage, FLOOR, useProgress } from "./ExerciseDemo";
import { Text } from "./Text";
import { Icon } from "./ui";

/**
 * @param onOpen what tapping the poster does
 * @param onStart starts it, with the round button. Without it, the whole poster is one button.
 */
export function RoutinePoster({ routine, onOpen, onStart, openLabel, height = 148 }: { routine: Routine; onOpen: () => void; onStart?: () => void; openLabel: string; height?: number }) {
  const [plays, setPlays] = useState(0);
  const paint = enamel[routinePaint(routine) ?? ""] ?? platePaint.black;
  const ink = inkOn(paint);
  const shown = routine.exercises.find((e) => MOVES[e.exerciseId])?.exerciseId;
  const sets = routine.exercises.reduce((n, e) => n + e.sets.length, 0);
  const list = routine.exercises.map((e) => exerciseById(e.exerciseId).name).join(", ");
  const badge = (
    <View style={[s.play, { backgroundColor: ink }]}>
      <Icon name="play" size={20} color={paint} />
    </View>
  );
  return (
    <View style={[s.poster, { minHeight: height, backgroundColor: paint }]} onPointerEnter={() => setPlays((n) => n + 1)}>
      {shown ? (
        <View aria-hidden pointerEvents="none" style={s.figure}>
          <Figure key={plays} exerciseId={shown} moving={plays > 0} />
        </View>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel={openLabel} onPress={onOpen} style={({ pressed }) => [s.words, pressed && { opacity: 0.75 }]}>
        <Text style={[s.name, { color: ink }]} numberOfLines={2}>
          {routine.name}
        </Text>
        <Text style={[s.list, { color: ink }]} numberOfLines={2}>
          {list || "No exercises yet"}
        </Text>
        {sets ? <Text style={[s.list, { color: ink, fontWeight: "700" }]}>{sets} sets</Text> : null}
      </Pressable>
      {onStart ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Start ${routine.name}`} onPress={onStart} style={({ pressed }) => [s.corner, pressed && { opacity: 0.75 }]}>
          {badge}
        </Pressable>
      ) : (
        <View pointerEvents="none" style={s.corner}>
          {badge}
        </View>
      )}
    </View>
  );
}

/** Still until it's pointed at. Then it does two repetitions. */
function Figure({ exerciseId, moving }: { exerciseId: string; moving: boolean }) {
  const id = `r${useId().replace(/\W/g, "")}`;
  const calm = useReducedMotion();
  const focused = useIsFocused();
  const t = useProgress(moving && focused && calm === false, 2);
  return (
    <Svg width="100%" height="100%" viewBox="0 -14 200 162" preserveAspectRatio="xMidYMax meet">
      <Defs>
        <LinearGradient id={`${id}rubber`} x1="0" y1="0" x2="0.35" y2="1">
          {art.rubber.map((c, i) => (
            <Stop key={c} offset={i / 2} stopColor={c} />
          ))}
        </LinearGradient>
      </Defs>
      <Ellipse cx={100} cy={FLOOR + 1} rx={84} ry={5} fill={art.dark} opacity={0.28} />
      <DemoStage exerciseId={exerciseId} t={t} calm={false} paint={`url(#${id}rubber)`} />
    </Svg>
  );
}

const s = themedStyles(() => ({
  poster: { borderRadius: radius.md, overflow: "hidden", flexGrow: 1 },
  figure: { position: "absolute", right: 44, bottom: 0, top: 6, width: "46%" },
  words: { flexGrow: 1, paddingLeft: space.lg, paddingVertical: space.md, paddingRight: "46%", gap: 4 },
  name: { ...plate, fontSize: 42, lineHeight: 42 },
  list: { fontSize: 13, lineHeight: 18 },
  corner: { position: "absolute", right: 0, bottom: 0, padding: space.md },
  play: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", paddingLeft: 3 },
}));
