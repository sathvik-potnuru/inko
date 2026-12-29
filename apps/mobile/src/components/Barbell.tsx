/**
 * Inko's own mark: a loaded barbell that says something true. For the week, each
 * training day is a plate in the paint of the muscle trained that day. For a set,
 * they're the real plates to put on each side.
 */
import { useIsFocused } from "expo-router";
import { useEffect, useId, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import { loadingMs, plateOut, whip } from "../lib/barMotion";
import { MUSCLE_LABEL } from "../lib/exercises";
import type { Loaded } from "../lib/plates";
import { weekPlates } from "../lib/plates";
import { useReducedMotion } from "../lib/platform";
import { dayKey, weekDays } from "../lib/stats";
import { useStore } from "../store";
import { colors, enamel, equipmentArt as art, font, inkOn, platePaint, space, themedStyles } from "../theme";
import { PLATE_FACE } from "./fonts";
import { Text } from "./Text";
import { useSeen } from "./useDrawIn";

export interface Drawn {
  key: string;
  /** Missing for a plate that isn't on yet, drawn as an outline. */
  paint?: string;
  size: number;
  /** The day, on a plate or in the outline that waits for today. */
  letter?: string;
}

const GAP = 3;

interface BarProps {
  plates: readonly Drawn[];
  width: number;
  height: number;
  /** How wide a plate is. */
  thick: number;
  /** Milliseconds since the plates began to go on. Without it they're all on. */
  ms?: number;
}

/** The bar from the front, the same on both sides. */
export function Bar({ plates, width, height, thick, ms = Infinity }: BarProps) {
  const id = `b${useId().replace(/\W/g, "")}`;
  const on = plates.filter((p) => p.paint).length;
  const dip = ms === Infinity ? 0 : whip(ms, on) * height * 0.09;
  const middle = height / 2;
  const rod = Math.max(5, height * 0.075);
  // The plates sit near the ends, with a little of the sleeve to see outside them.
  const inside = width / 2 - plates.length * (thick + GAP) - Math.max(14, width * 0.035);
  const large = thick >= 24;
  // Three letters when they fit across the plate, or only the first.
  const day = (p: Drawn) => (large ? p.letter : p.letter?.slice(0, 1));
  const daySize = large ? thick * 0.62 : thick * 0.9;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={`${id}steel`} x1="0" y1="0" x2="0" y2="1">
          {art.steel.map((c, i) => (
            <Stop key={c} offset={i / 2} stopColor={c} />
          ))}
        </LinearGradient>
      </Defs>
      {/* The ends go down while the middle goes up. */}
      <Path
        d={`M2 ${middle - rod / 2 + dip}Q${width / 2} ${middle - rod / 2 - dip * 2} ${width - 2} ${middle - rod / 2 + dip}V${middle + rod / 2 + dip}Q${width / 2} ${middle + rod / 2 - dip * 2} 2 ${middle + rod / 2 + dip}Z`}
        fill={`url(#${id}steel)`}
      />
      {([-1, 1] as const).map((flip) => (
        <G key={flip} transform={`translate(0 ${dip * 0.6})`}>
          <Rect x={width / 2 + flip * (inside - 7) - 4} y={middle - rod * 1.3} width={8} height={rod * 2.6} rx={2} fill={`url(#${id}steel)`} />
          {plates.map((p, i) => {
            const h = (height - 2) * (large ? 0.9 : 1) * p.size;
            const x = width / 2 + flip * (inside + i * (thick + GAP)) - (flip < 0 ? thick : 0);
            const box = { y: middle - h / 2, height: h, rx: Math.min(7, thick / 4) };
            const words = p.letter ? (
              <SvgText x={x + thick / 2} y={middle + daySize * 0.35} fontSize={daySize} fontFamily={PLATE_FACE.fontFamily} textAnchor="middle" fill={p.paint ? inkOn(p.paint) : colors.accent}>
                {day(p)}
              </SvgText>
            ) : null;
            if (!p.paint)
              return (
                <G key={p.key}>
                  <Rect {...box} x={x + 1} width={thick - 2} fill={colors.bg} stroke={words ? colors.accent : colors.textFaint} strokeWidth={words ? 2.5 : 1.5} strokeDasharray={words ? undefined : "4 4"} />
                  {words}
                </G>
              );
            const out = ms === Infinity ? 0 : plateOut(ms, i);
            return (
              <G key={p.key} transform={`translate(${flip * out * width * 0.3} 0)`} opacity={Math.min(1, (1 - out) * 6)}>
                <Rect {...box} x={x} width={thick} fill={p.paint} />
                {/* The light catches one edge, and the other is in shade. */}
                <Rect {...box} x={x} width={thick * 0.14} fill={art.shine} opacity={0.32} />
                <Rect {...box} x={x + thick * 0.86} width={thick * 0.14} fill={art.dark} opacity={0.3} />
                {/* The raised rings of a rubber plate, seen from the side. */}
                {large
                  ? [0.13, 0.87].map((at) => <Rect key={at} x={x + thick * 0.14} y={box.y + h * at - 1.5} width={thick * 0.72} height={3} fill={art.dark} opacity={0.28} />)
                  : null}
                {words}
              </G>
            );
          })}
        </G>
      ))}
    </Svg>
  );
}

/**
 * This week on the bar: a plate for each day trained, then today's outline if it's
 * still to do, then outlines up to the weekly goal. The plates go on when Home
 * opens, after each new training day, and when it's tapped.
 */
export function WeekBarbell({ height = 96 }: { height?: number }) {
  const [width, setWidth] = useState(0);
  const [plays, setPlays] = useState(0);
  const workouts = useStore((st) => st.workouts);
  const goal = useStore((st) => st.profile.weeklyGoal);
  const days = weekPlates(workouts);
  const today = weekDays(workouts).find((d) => d.key === dayKey(new Date()) && !d.done);
  const plates: Drawn[] = [
    ...days.map((d) => ({ key: d.key, paint: enamel[d.muscle ?? ""] ?? platePaint.black, size: 1, letter: d.name.slice(0, 3) })),
    // Today stands out only while the goal still needs it. A rest day is fine.
    ...Array.from({ length: Math.max(0, goal - days.length) }, (_, i) => ({ key: `left${i}`, size: 1, letter: i === 0 ? today?.name.slice(0, 3) : undefined })),
  ];
  const said = days.map((d) => `${d.name}${d.muscle ? `, mostly ${MUSCLE_LABEL[d.muscle].toLowerCase()}` : ""}`).join("; ");
  // Seven plates on each side must still leave some bar in the middle on a small phone.
  const thick = Math.min(58, (width * 0.4) / Math.max(1, plates.length) - GAP);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${days.length} of ${goal} days this week. ${said}`}
      accessibilityHint="Loads the bar again"
      onPress={() => setPlays(plays + 1)}
      style={{ height }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 ? <Loading key={`${plays} ${days.length}`} plates={plates} width={width} height={height} thick={thick} /> : null}
    </Pressable>
  );
}

/** On its own, so only the bar is drawn again as it moves. With less motion, the plates are simply on. */
function Loading(bar: Omit<BarProps, "ms">) {
  const calm = useReducedMotion();
  const focused = useIsFocused();
  const { ref, seen } = useSeen();
  const [ms, setMs] = useState(0);
  const total = loadingMs(bar.plates.filter((p) => p.paint).length);
  useEffect(() => {
    if (calm !== false || !focused || !seen) return;
    let start = 0;
    let frame = requestAnimationFrame(function tick(now) {
      start ||= now;
      setMs(now - start);
      if (now - start < total) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      // Leaving halfway must not leave a plate in the air.
      setMs(total);
    };
  }, [calm, focused, seen, total]);
  return (
    <View ref={ref}>
      <Bar {...bar} ms={calm || ms >= total ? undefined : ms} />
    </View>
  );
}

/** The plates for a set, with the words for one side: "20 + 5 each side". */
export function SetPlates({ loaded, unit }: { loaded: Loaded; unit: string }) {
  const each = loaded.side.map((p) => p.weight).join(" + ");
  const words = each ? `${each} ${unit} each side` : "Only the bar";
  return (
    <View style={s.set} accessible accessibilityLabel={`${words}, with a ${loaded.bar} ${unit} bar`}>
      <Bar plates={loaded.side.map((p, i) => ({ key: `${i}`, paint: platePaint[p.paint], size: p.size }))} width={140} height={30} thick={7} />
      <Text style={[font.small, { flexShrink: 1 }]}>{words}</Text>
    </View>
  );
}

const s = themedStyles(() => ({ set: { flexDirection: "row", alignItems: "center", gap: space.md } }));
