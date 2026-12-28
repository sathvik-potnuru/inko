/**
 * A small figure doing the exercise, on the same dark tile as the equipment.
 * Pointing at an exercise's picture shows it beside the picture; tapping the
 * picture opens it larger, because phones have no pointer. The movements are in
 * lib/moves.ts.
 */
import { useEffect, useId, useRef, useState, type ComponentRef } from "react";
import { BackHandler, Platform, Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Polygon, Polyline, RadialGradient, Rect, Stop } from "react-native-svg";
import { create } from "zustand";
import { exerciseById, MUSCLE_LABEL } from "../lib/exercises";
import { CUES, frontJoints, MOVES, sideJoints, type FrontMove, type Load, type Point, type SideMove } from "../lib/moves";
import { warmupById } from "../lib/warmup";
import { useReducedMotion } from "../lib/platform";
import { colors, darkMuscles, equipmentArt as art, font, radius, space, themedStyles } from "../theme";
import { EquipmentIcon } from "./EquipmentIcon";
import { Text } from "./Text";
import { IconButton } from "./ui";

/** Where the ground is in the drawing. */
export const FLOOR = 138;
const UP_MS = 1000;
const HOLD_MS = 300;
const DOWN_MS = 1200;
const CYCLE_MS = UP_MS + DOWN_MS + HOLD_MS * 2;

const ease = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

/** Where the movement is after `ms`: 0 at the start pose, 1 at the end pose. */
function progressAt(ms: number): number {
  const t = ms % CYCLE_MS;
  if (t < HOLD_MS) return 0;
  if (t < HOLD_MS + UP_MS) return ease((t - HOLD_MS) / UP_MS);
  if (t < HOLD_MS * 2 + UP_MS) return 1;
  return 1 - ease((t - HOLD_MS * 2 - UP_MS) / DOWN_MS);
}

/**
 * Runs only while the figure is on screen.
 *
 * @param times how many repetitions before it rests at the start, or endless
 */
export function useProgress(moving: boolean, times = Infinity): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!moving) return;
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      if (now - start >= CYCLE_MS * times) return setT(0);
      setT(progressAt(now - start));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [moving, times]);
  return t;
}

const add = (a: Point, x: number, y: number): Point => [a[0] + x, a[1] + y];
const along = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function Limb({ points, width, color }: { points: readonly Point[]; width: number; color: string }) {
  return <Polyline points={points.map((p) => p.join(",")).join(" ")} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}

/** A filled shape with rounded corners. */
function Block({ points, width, color }: { points: readonly Point[]; width: number; color: string }) {
  return <Polygon points={points.map((p) => p.join(",")).join(" ")} fill={color} stroke={color} strokeWidth={width} strokeLinejoin="round" />;
}

function Rod({ from, to, width = 3 }: { from: Point; to: Point; width?: number }) {
  return (
    <>
      <Limb points={[from, to]} width={width} color={art.steelLow} />
      <Limb points={[add(from, 0, -0.6), add(to, 0, -0.6)]} width={width * 0.4} color={art.steelHigh} />
    </>
  );
}

/** The weight in the hands. `paint` is the shaded rubber. */
function Weight({ kind, at, paint, color }: { kind: Load; at: Point; paint: string; color: string }) {
  const [x, y] = at;
  if (kind === "plate") {
    return (
      <>
        <Circle cx={x} cy={y} r={14} fill={paint} />
        <Circle cx={x} cy={y} r={10.5} fill="none" stroke={color} strokeWidth={1.6} />
        <Circle cx={x} cy={y} r={3} fill={art.steelHigh} />
      </>
    );
  }
  if (kind === "dumbbell") {
    return (
      <>
        <Rod from={[x - 7, y]} to={[x + 7, y]} />
        <Rect x={x - 11} y={y - 5.5} width={6} height={11} rx={1.8} fill={paint} />
        <Rect x={x + 5} y={y - 5.5} width={6} height={11} rx={1.8} fill={paint} />
        <Rect x={x - 6.4} y={y - 5} width={1.4} height={10} fill={color} />
        <Rect x={x + 5} y={y - 5} width={1.4} height={10} fill={color} />
      </>
    );
  }
  if (kind === "ball") {
    return (
      <>
        <Circle cx={x} cy={y} r={9} fill={paint} />
        <Circle cx={x} cy={y} r={5.5} fill="none" stroke={color} strokeWidth={1.5} />
      </>
    );
  }
  if (kind === "kettlebell") {
    return (
      <>
        <Circle cx={x} cy={y + 3} r={5.5} fill="none" stroke={art.steelHigh} strokeWidth={2.4} />
        <Circle cx={x} cy={y + 13} r={9} fill={paint} />
        <Circle cx={x} cy={y + 13} r={5} fill="none" stroke={color} strokeWidth={1.5} />
      </>
    );
  }
  return <Circle cx={x} cy={y} r={kind === "bar" ? 3.6 : 4.4} fill={kind === "bar" ? art.steelHigh : color} />;
}

/** A whole barbell from the front, at the height of the hands. */
function FrontBarbell({ y, paint, color }: { y: number; paint: string; color: string }) {
  return (
    <>
      <Rod from={[36, y]} to={[164, y]} />
      {[42, 152].map((x) => (
        <G key={x}>
          <Rect x={x} y={y - 15} width={6} height={30} rx={2} fill={paint} />
          <Rect x={x + 2.2} y={y - 14} width={1.6} height={28} fill={color} />
        </G>
      ))}
    </>
  );
}

/** Colours for the body. The working muscle has the muscle group's colour. */
function shades(muscle: string, color: string) {
  const on = (m: string, plain: string) => (muscle === m ? color : plain);
  return {
    upperArm: on("arms", art.skin),
    shoulder: on("shoulders", art.skin),
    chest: muscle === "chest" || muscle === "back" ? color : art.shirt,
    middle: on("core", art.shirt),
    leg: muscle === "cardio" ? color : on("legs", art.shorts),
  };
}

function SideFigure({ move, t, muscle, color, paint, calf }: { move: SideMove; t: number; muscle: string; color: string; paint: string; calf: boolean }) {
  const j = sideJoints(move, t);
  const c = shades(muscle, color);
  const shin = Math.hypot(j.foot[0] - j.knee[0], j.foot[1] - j.knee[1]) || 1;
  const down: Point = [(j.foot[0] - j.knee[0]) / shin, (j.foot[1] - j.knee[1]) / shin];
  // Flat on the floor, or at a right angle to the shin.
  const toe: Point = j.toe ?? (j.foot[1] >= 133 ? add(j.foot, 10, 1.5) : add(j.foot, down[1] * 9, -down[0] * 9));
  const ankle = move.from.lean > 45 ? -7 : 7;
  const loadAt: Point =
    move.at === "shoulder"
      ? add(j.shoulder, -5, -4)
      : move.at === "foot"
        ? move.load === "plate"
          ? add(j.foot, down[0] * 20, down[1] * 20)
          : add(j.foot, down[1] * ankle - down[0] * 4, -down[0] * ankle - down[1] * 4)
        : j.hand;
  const back = (points: readonly Point[], width: number, shade: string) => (
    <G opacity={0.55}>
      <Limb points={points} width={width} color={shade} />
    </G>
  );
  return (
    <>
      {j.foot2 && j.knee2 ? back([j.hip, j.knee2, j.foot2, add(j.foot2, 8, 2)], 8, c.leg) : null}
      {j.hand2 && j.elbow2 ? back([j.shoulder, j.elbow2, j.hand2], 6.5, art.skin) : null}
      {move.lever ? <Rod from={move.lever} to={j.hand} width={3.6} /> : null}
      {move.cable ? <Limb points={[move.cable, move.at === "foot" ? loadAt : j.hand]} width={1.2} color={art.steelHigh} /> : null}
      {move.load === "plate" && move.at === "foot" ? (
        <Rod from={add(j.foot, down[0] * 4 - down[1] * 13, down[1] * 4 + down[0] * 13)} to={add(j.foot, down[0] * 4 + down[1] * 13, down[1] * 4 - down[0] * 13)} width={5} />
      ) : null}

      <Limb points={[j.foot, toe]} width={5.5} color={art.shoe} />
      <Limb points={[j.knee, j.foot]} width={7.5} color={calf ? color : art.skin} />
      <Limb points={[j.hip, j.knee]} width={10.5} color={calf ? art.shorts : c.leg} />
      <Limb points={[along(j.hip, j.shoulder, 0.95), along(j.hip, j.shoulder, 1.15)]} width={6} color={art.skin} />
      <Limb points={[j.hip, along(j.hip, j.shoulder, 0.45)]} width={13} color={c.middle} />
      <Limb points={[along(j.hip, j.shoulder, 0.5), along(j.hip, j.shoulder, 0.92)]} width={15} color={c.chest} />
      <Circle cx={j.head[0]} cy={j.head[1]} r={9} fill={art.skin} />

      {move.load ? <Weight kind={move.load} at={loadAt} paint={paint} color={color} /> : null}
      <Limb points={[j.elbow, j.hand]} width={6} color={art.skin} />
      <Limb points={[j.shoulder, j.elbow]} width={7.5} color={c.upperArm} />
      <Circle cx={j.shoulder[0]} cy={j.shoulder[1]} r={6} fill={c.shoulder} />
      <Circle cx={j.hand[0]} cy={j.hand[1]} r={3.6} fill={art.skin} />
    </>
  );
}

function FrontFigure({ move, t, muscle, color, paint }: { move: FrontMove; t: number; muscle: string; color: string; paint: string }) {
  const c = shades(muscle, color);
  const sides = ([-1, 1] as const).map((flip) => ({ flip, j: frontJoints(move, t, flip) }));
  const left = sides[0]!.j;
  const right = sides[1]!.j;
  // The middle of the shoulders. It moves sideways when the body leans.
  const top: Point = [(left.shoulder[0] + right.shoulder[0]) / 2, (left.shoulder[1] + right.shoulder[1]) / 2];
  const y = (top[1] + left.hip[1]) / 2;
  const x = (top[0] + 100) / 2;
  const neck = (top[0] - 100) * 0.3;
  return (
    <>
      {move.cable ? (move.together ? sides.slice(1) : sides).map(({ flip, j }) => <Limb key={flip} points={[[100 + move.cable![0] * flip, move.cable![1]], j.hand]} width={1.2} color={art.steelHigh} />) : null}
      {sides.map(({ flip, j }) => (
        <G key={flip}>
          <Limb points={[j.foot, add(j.foot, 5 * flip, 1.5)]} width={5.5} color={art.shoe} />
          <Limb points={[j.knee, j.foot]} width={7.5} color={art.skin} />
          <Limb points={[j.hip, j.knee]} width={10.5} color={c.leg} />
        </G>
      ))}
      <Limb points={[[top[0] + neck, top[1] - 12], top]} width={6} color={art.skin} />
      <Block points={[left.hip, right.hip, [x + 5, y], [x - 5, y]]} width={11} color={c.middle} />
      <Block points={[[left.shoulder[0] + 5, left.shoulder[1] + 4], [right.shoulder[0] - 5, right.shoulder[1] + 4], [x + 5, y], [x - 5, y]]} width={12} color={c.chest} />
      <Circle cx={top[0] + neck * 1.4} cy={top[1] - 17} r={9} fill={art.skin} />
      {move.load === "barbell" ? <FrontBarbell y={right.hand[1]} paint={paint} color={color} /> : null}
      {move.load && move.together ? <Weight kind={move.load} at={right.hand} paint={paint} color={color} /> : null}
      {sides.map(({ flip, j }) => (
        <G key={flip}>
          {move.load && move.load !== "barbell" && !move.together ? <Weight kind={move.load} at={j.hand} paint={paint} color={color} /> : null}
          <Limb points={[j.elbow, j.hand]} width={6} color={art.skin} />
          <Limb points={[j.shoulder, j.elbow]} width={7.5} color={c.upperArm} />
          <Circle cx={j.shoulder[0]} cy={j.shoulder[1]} r={6} fill={c.shoulder} />
          <Circle cx={j.hand[0]} cy={j.hand[1]} r={3.6} fill={art.skin} />
        </G>
      ))}
    </>
  );
}

/** Exercises where the lower leg does the work. */
const CALVES = new Set(["calf_raise", "seated_calf_raise"]);

/** The movement of an exercise or a warm-up. */
const moveOf = (id: string) => MOVES[id] ?? warmupById(id)?.move;

/** Only the figure and what it holds, for drawing inside another picture. `paint` is the shaded rubber. */
export function DemoFigure({ exerciseId, t, paint }: { exerciseId: string; t: number; paint: string }) {
  const move = moveOf(exerciseId);
  if (!move) return null;
  const muscle = warmupById(exerciseId)?.muscle ?? exerciseById(exerciseId).muscleGroup;
  const shared = { muscle, color: darkMuscles[muscle] ?? art.steelHigh, paint };
  return move.view === "side" ? <SideFigure move={move} t={t} calf={CALVES.has(exerciseId)} {...shared} /> : <FrontFigure move={move} t={t} {...shared} />;
}

/** The figure on its bench or machine. When `calm`, it's the end over a faint start. */
export function DemoStage({ exerciseId, t, calm, paint }: { exerciseId: string; t: number; calm: boolean; paint: string }) {
  const move = moveOf(exerciseId);
  if (!move) return null;
  return (
    <>
      {move.posts?.map(([x1, y1, x2, y2], i) => <Rod key={i} from={[x1, y1]} to={[x2, y2]} width={4} />)}
      {move.pads?.map(([x1, y1, x2, y2], i) => (
        <G key={i}>
          <Limb points={[[x1, y1], [x2, y2]]} width={7} color={art.pad} />
          <Limb points={[[x1, y1 - 1.8], [x2, y2 - 1.8]]} width={1.4} color={art.padShine} />
        </G>
      ))}
      {calm ? (
        <G opacity={0.3}>
          <DemoFigure exerciseId={exerciseId} t={0} paint={paint} />
        </G>
      ) : null}
      <DemoFigure exerciseId={exerciseId} t={calm ? 1 : t} paint={paint} />
    </>
  );
}

/** The moving figure. With less motion turned on, it shows the end over a faint start. */
export function ExerciseDemo({ exerciseId, width }: { exerciseId: string; width: number }) {
  const id = `d${useId().replace(/\W/g, "")}`;
  const calm = useReducedMotion();
  const t = useProgress(calm === false);
  if (!moveOf(exerciseId)) return null;
  const stops = (list: readonly string[]) => list.map((c, i) => <Stop key={i} offset={i / (list.length - 1)} stopColor={c} />);
  return (
    <View aria-hidden style={{ width, height: width * 0.86, overflow: "hidden" }}>
      <Svg width={width} height={width * 0.86} viewBox="0 -24 200 172">
        <Defs>
          <RadialGradient id={`${id}tile`} cx="50%" cy="25%" r="85%">
            {stops(art.tile)}
          </RadialGradient>
          <LinearGradient id={`${id}rubber`} x1="0" y1="0" x2="0.35" y2="1">
            {stops(art.rubber)}
          </LinearGradient>
        </Defs>
        <Rect x={0} y={-24} width={200} height={172} fill={`url(#${id}tile)`} />
        <Line x1={0} y1={FLOOR + 1} x2={200} y2={FLOOR + 1} stroke={art.steelLow} strokeOpacity={0.5} strokeWidth={1.2} />
        <DemoStage exerciseId={exerciseId} t={t} calm={calm === true} paint={`url(#${id}rubber)`} />
      </Svg>
    </View>
  );
}

type Shown = { exerciseId: string; /** The picture's place on screen, or null to show it large in the middle. */ beside: { x: number; y: number; size: number } | null };
const useShown = create<{ shown: Shown | null }>(() => ({ shown: null }));
const hide = () => useShown.setState({ shown: null });

/** The exercise's equipment. Point at it or tap it to see the exercise done. */
export function EquipmentBadge({ exerciseId, size = 52 }: { exerciseId: string; size?: number }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hovering = useRef(false);
  const leave = () => {
    clearTimeout(timer.current);
    if (hovering.current && useShown.getState().shown?.beside) hide();
    hovering.current = false;
  };
  useEffect(() => leave, []);

  if (!MOVES[exerciseId]) return <EquipmentIcon exerciseId={exerciseId} size={size} />;
  return (
    <Pressable
      ref={ref}
      accessibilityLabel={`How to do ${exerciseById(exerciseId).name}`}
      onHoverIn={() => {
        // A short wait, so moving across the list doesn't flash cards.
        timer.current = setTimeout(() => {
          hovering.current = true;
          ref.current?.measureInWindow((x, y) => {
            if (hovering.current) useShown.setState({ shown: { exerciseId, beside: { x, y, size } } });
          });
        }, 120);
      }}
      onHoverOut={leave}
      onPress={() => {
        clearTimeout(timer.current);
        hovering.current = false;
        useShown.setState({ shown: { exerciseId, beside: null } });
      }}
    >
      <EquipmentIcon exerciseId={exerciseId} size={size} />
    </Pressable>
  );
}

const CARD = 236;

/** Draws the card over every screen. Mounted once, in app/_layout.tsx. */
export function DemoHost() {
  const shown = useShown((st) => st.shown);
  const host = useRef<ComponentRef<typeof View>>(null);
  const [area, setArea] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [cardHeight, setCardHeight] = useState(270);
  const large = shown !== null && !shown.beside;

  useEffect(() => {
    if (!shown) return;
    host.current?.measureInWindow((x, y, width, height) => setArea({ x, y, width, height }));
    if (Platform.OS === "web") {
      const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();
      // Scrolling moves the picture away from its card.
      const onScroll = () => useShown.getState().shown?.beside && hide();
      window.addEventListener("keydown", onKey);
      window.addEventListener("scroll", onScroll, true);
      return () => {
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("scroll", onScroll, true);
      };
    }
    const sub = BackHandler.addEventListener("hardwareBackPress", () => (hide(), true));
    return () => sub.remove();
  }, [shown]);

  if (!shown) return null;
  const exercise = exerciseById(shown.exerciseId);
  const width = large ? Math.min(340, (area.width || 360) - space.xl * 2) : CARD;
  const place = shown.beside && {
    position: "absolute" as const,
    left: Math.min(shown.beside.x - area.x + shown.beside.size + 10, area.width - CARD - 8),
    top: Math.max(8, Math.min(shown.beside.y - area.y - 40, area.height - cardHeight - 8)),
  };
  return (
    <View ref={host} pointerEvents={large ? "auto" : "none"} style={[s.host, large && s.scrim]}>
      {large ? <Pressable style={StyleSheet.absoluteFill} onPress={hide} accessibilityLabel="Close" /> : null}
      {area.width > 0 ? (
        <View key={shown.exerciseId} onLayout={(e) => setCardHeight(e.nativeEvent.layout.height)} style={[s.card, { width }, place]}>
          <ExerciseDemo exerciseId={shown.exerciseId} width={width - 2} />
          <View style={s.words}>
            <View style={{ flex: 1 }}>
              <Text style={font.body}>{exercise.name}</Text>
              <Text style={font.small}>{CUES[shown.exerciseId] ?? MUSCLE_LABEL[exercise.muscleGroup]}</Text>
            </View>
            {large ? <IconButton name="close" label="Close" onPress={hide} size={22} color={colors.text} /> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => ({
  host: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 90, alignItems: "center", justifyContent: "center" },
  scrim: { backgroundColor: colors.scrim },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: "hidden", borderWidth: 1, borderColor: colors.border },
  words: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.md },
}));
