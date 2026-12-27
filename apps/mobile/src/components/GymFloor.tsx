/**
 * A small gym seen from above at an angle, the header of Train. Choosing a
 * routine lights up what it uses. Tapping a piece
 * opens its page: how to use it, and its exercises. Only the
 * figure moves. The places are in lib/gymFloor.ts.
 */
import { useIsFocused, useRouter } from "expo-router";
import { memo, useId, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Polygon, Stop } from "react-native-svg";
import { exercisesAt, FLOOR, PLACE, project, STATIONS, tapArea, VIEW, type StationId } from "../lib/gymFloor";
import { useReducedMotion } from "../lib/platform";
import { colors, equipmentArt as art, font, radius, space, themedStyles } from "../theme";
import { DemoFigure, useProgress } from "./ExerciseDemo";
import { Text } from "./Text";

/** The colours of a thing's top, left and right side. The light is at the top left. */
type Sides = readonly string[];
type Spot = readonly [x: number, y: number, z: number];

const points = (...list: Spot[]) => list.map((p) => project(...p).map((n) => n.toFixed(1)).join(",")).join(" ");

/** A shape in x and z, stretched along y. Its corners go clockwise as seen from the front. */
function Prism({ shape, y, deep, paint }: { shape: readonly (readonly [x: number, z: number])[]; y: number; deep: number; paint: Sides }) {
  return (
    <>
      {shape.map(([x1, z1], i) => {
        const [x2, z2] = shape[(i + 1) % shape.length]!;
        // Which way this side points, away from the shape.
        const nx = z1 - z2;
        const nz = x2 - x1;
        if (nx + nz <= 0.01) return null;
        return <Polygon key={i} points={points([x1, y, z1], [x2, y, z2], [x2, y + deep, z2], [x1, y + deep, z1])} fill={nz > Math.abs(nx) * 0.6 ? paint[0] : paint[2]} />;
      })}
      <Polygon points={points(...shape.map(([x, z]): Spot => [x, y + deep, z]))} fill={paint[1]} />
    </>
  );
}

function Box({ at: [x, y, z], size: [w, d, h], paint }: { at: Spot; size: Spot; paint: Sides }) {
  return <Prism shape={[[x, z], [x, z + h], [x + w, z + h], [x + w, z]]} y={y} deep={d} paint={paint} />;
}

function Bar({ from, to, width = 2.6 }: { from: Spot; to: Spot; width?: number }) {
  const [x1, y1] = project(...from);
  const [x2, y2] = project(...to);
  return (
    <>
      <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={art.steelLow} strokeWidth={width} strokeLinecap="round" />
      <Line x1={x1} y1={y1 - width * 0.2} x2={x2} y2={y2 - width * 0.2} stroke={art.steelHigh} strokeWidth={width * 0.4} strokeLinecap="round" />
    </>
  );
}

/** A round plate standing on its edge, facing along x. */
function Plate({ at: [x, y, z], r, thick = 5, ring }: { at: Spot; r: number; thick?: number; ring: string }) {
  const disc = (dx: number, size: number, fill: string, stroke?: string) => {
    const [px, py] = project(x + dx, y, z);
    return <Circle r={size} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.6 : 0} transform={`matrix(-0.866 0.5 0 -1 ${px} ${py})`} />;
  };
  return (
    <>
      {disc(0, r, art.black[0]!)}
      {disc(thick * 0.5, r, art.black[0]!)}
      {disc(thick, r, art.black[1]!)}
      {disc(thick, r * 0.68, "none", ring)}
      {disc(thick, r * 0.24, art.steelHigh)}
    </>
  );
}

const { iron, black, leather } = art;
const bronze = art.bronze[0]!;

/** Each piece, from its own corner of the floor. The parts at the back come first. */
const DRAW: Record<StationId, (x: number, y: number) => ReactNode> = {
  bars: (x, y) => (
    <>
      <Box at={[x + 14, y + 20, 0]} size={[56, 5, 3]} paint={black} />
      <Box at={[x + 18, y + 20, 3]} size={[5, 5, 72]} paint={iron} />
      <Box at={[x + 61, y + 20, 3]} size={[5, 5, 72]} paint={iron} />
      <Box at={[x + 32, y + 21, 34]} size={[20, 5, 24]} paint={leather} />
      <Box at={[x + 18, y + 25, 30]} size={[5, 30, 4]} paint={leather} />
      <Box at={[x + 61, y + 25, 30]} size={[5, 30, 4]} paint={leather} />
      <Box at={[x + 14, y + 25, 0]} size={[5, 42, 3]} paint={black} />
      <Box at={[x + 65, y + 25, 0]} size={[5, 42, 3]} paint={black} />
      <Bar from={[x + 8, y + 24, 75]} to={[x + 76, y + 24, 75]} width={3.4} />
    </>
  ),
  rack: (x, y) => (
    <>
      <Box at={[x + 16, y + 16, 0]} size={[5, 5, 64]} paint={iron} />
      <Box at={[x + 63, y + 16, 0]} size={[5, 5, 64]} paint={iron} />
      <Box at={[x + 16, y + 16, 60]} size={[52, 4, 4]} paint={iron} />
      <Box at={[x + 16, y + 21, 0]} size={[5, 34, 3]} paint={black} />
      <Box at={[x + 63, y + 21, 0]} size={[5, 34, 3]} paint={black} />
      <Box at={[x + 37, y + 32, 0]} size={[10, 42, 9]} paint={black} />
      <Box at={[x + 33, y + 26, 9]} size={[18, 54, 5]} paint={leather} />
      <Plate at={[x + 4, y + 24, 40]} r={13} ring={bronze} />
      <Bar from={[x - 2, y + 24, 40]} to={[x + 86, y + 24, 40]} width={3} />
      <Plate at={[x + 73, y + 24, 40]} r={13} ring={bronze} />
    </>
  ),
  cable: (x, y) => (
    <>
      {[x + 6, x + 62].map((side) => (
        <G key={side}>
          <Box at={[side, y + 20, 0]} size={[16, 22, 4]} paint={black} />
          <Box at={[side + 3, y + 24, 4]} size={[10, 14, 34]} paint={black} />
          {[10, 16, 22, 28].map((z) => (
            <Polygon key={z} points={points([side + 3, y + 38, z], [side + 13, y + 38, z], [side + 13, y + 38, z + 1.4], [side + 3, y + 38, z + 1.4])} fill={bronze} />
          ))}
          <Box at={[side + 6, y + 22, 4]} size={[4, 4, 66]} paint={iron} />
        </G>
      ))}
      <Box at={[x + 6, y + 22, 68]} size={[72, 5, 5]} paint={iron} />
      <Bar from={[x + 42, y + 27, 68]} to={[x + 42, y + 27, 46]} width={1.2} />
      <Bar from={[x + 30, y + 27, 45]} to={[x + 54, y + 27, 45]} width={3.2} />
    </>
  ),
  dumbbells: (x, y) => (
    <>
      <Box at={[x + 8, y + 12, 0]} size={[4, 22, 24]} paint={iron} />
      <Box at={[x + 72, y + 12, 0]} size={[4, 22, 24]} paint={iron} />
      <Box at={[x + 10, y + 10, 22]} size={[64, 12, 2]} paint={iron} />
      {[0, 1, 2, 3, 4].map((i) => dumbbell(x + 13 + i * 12, y + 8, 24))}
      <Box at={[x + 10, y + 26, 9]} size={[64, 12, 2]} paint={iron} />
      {[0, 1, 2, 3, 4].map((i) => dumbbell(x + 13 + i * 12, y + 24, 11))}
    </>
  ),
  legs: (x, y) => (
    <>
      <Box at={[x + 6, y + 30, 0]} size={[74, 5, 3]} paint={black} />
      <Box at={[x + 6, y + 58, 0]} size={[74, 5, 3]} paint={black} />
      <Prism shape={[[x + 40, 3], [x + 72, 42], [x + 77, 42], [x + 46, 3]]} y={y + 30} deep={4} paint={iron} />
      <Plate at={[x + 62, y + 28, 34]} r={9} ring={bronze} />
      <Prism shape={[[x + 58, 38], [x + 61, 41], [x + 73, 27], [x + 70, 24]]} y={y + 34} deep={26} paint={iron} />
      <Prism shape={[[x + 6, 6], [x + 2, 32], [x + 8, 32], [x + 16, 11], [x + 38, 11], [x + 38, 6]]} y={y + 34} deep={24} paint={leather} />
      <Prism shape={[[x + 40, 3], [x + 72, 42], [x + 77, 42], [x + 46, 3]]} y={y + 60} deep={4} paint={iron} />
      <Plate at={[x + 62, y + 68, 34]} r={9} ring={bronze} />
    </>
  ),
  mat: (x, y) => {
    const [bx, by] = project(x + 70, y + 24, 8);
    return (
      <>
        <Box at={[x + 6, y + 36, 0]} size={[72, 34, 2.5]} paint={leather} />
        {[24, 42, 60].map((dx) => (
          <Polygon key={dx} points={points([x + dx, y + 36, 2.6], [x + dx + 1.2, y + 36, 2.6], [x + dx + 1.2, y + 70, 2.6], [x + dx, y + 70, 2.6])} fill={leather[1]} />
        ))}
        <Circle cx={bx} cy={by} r={8.5} fill={black[1]} />
        <Circle cx={bx - 1.5} cy={by - 2} r={6} fill={black[0]} />
        <Circle cx={bx} cy={by} r={8} fill="none" stroke={bronze} strokeWidth={1.3} />
      </>
    );
  },
};

function dumbbell(x: number, y: number, z: number) {
  return (
    <G key={x}>
      <Box at={[x, y, z]} size={[7, 5, 7]} paint={black} />
      <Box at={[x + 2, y + 5, z + 2]} size={[3, 5, 3]} paint={iron} />
      <Box at={[x, y + 10, z]} size={[7, 5, 7]} paint={black} />
    </G>
  );
}

const lines = (count: number, length: number) => Array.from({ length: count - 1 }, (_, i) => ((i + 1) * length) / count);

/** Everything that stands still. `lit` is null when all of it is lit. */
const Scene = memo(function Scene({ lit, pointed, edge }: { lit: readonly StationId[] | null; pointed: StationId | null; /** The theme's accent. */ edge: string }) {
  const { width: w, depth: d } = FLOOR;
  return (
    <>
      <Box at={[0, 0, -9]} size={[w, d, 9]} paint={art.slab} />
      {lines(6, w).map((x) => {
        const [a, b] = [project(x, 0), project(x, d)];
        return <Line key={x} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={art.floorLine} strokeWidth={0.8} />;
      })}
      {lines(4, d).map((y) => {
        const [a, b] = [project(0, y), project(w, y)];
        return <Line key={y} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={art.floorLine} strokeWidth={0.8} />;
      })}
      <Polygon points={points([0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0])} fill="none" stroke={edge} strokeWidth={1.6} strokeLinejoin="round" />
      {STATIONS.map(({ id, x, y }) => {
        const chosen = lit?.includes(id) || pointed === id;
        return chosen ? (
          <Polygon
            key={id}
            points={points([x + 3, y + 3, 0], [x + PLACE.width - 3, y + 3, 0], [x + PLACE.width - 3, y + PLACE.depth - 3, 0], [x + 3, y + PLACE.depth - 3, 0])}
            fill={bronze}
            fillOpacity={0.22}
            stroke={bronze}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
        ) : null;
      })}
      {STATIONS.map(({ id, x, y }) => (
        <G key={id} opacity={!lit || lit.includes(id) || pointed === id ? 1 : 0.28}>
          {DRAW[id](x, y)}
        </G>
      ))}
    </>
  );
});

const FIGURE = "dumbbell_curl";
const SIZE = 0.5;

/** Curls beside the dumbbells. On its own, so only it is drawn again as it moves. */
function Figure({ paint }: { paint: string }) {
  const calm = useReducedMotion();
  const t = useProgress(useIsFocused() && calm === false);
  // Its drawing is flat, so it's leaned to stand along x. (80, 138) is between its feet.
  const [x, y] = project(56, 178);
  return (
    <G transform={`matrix(${0.866 * SIZE} ${0.5 * SIZE} 0 ${SIZE} ${x - 80 * 0.866 * SIZE} ${y - (80 * 0.5 + 138) * SIZE})`}>
      <DemoFigure exerciseId={FIGURE} t={calm ? 1 : t} paint={paint} />
    </G>
  );
}

/** @param lit the pieces to light up, or null for all of them */
export function GymFloor({ lit, maxWidth = 620 }: { lit: readonly StationId[] | null; maxWidth?: number }) {
  const router = useRouter();
  const id = `g${useId().replace(/\W/g, "")}`;
  const [width, setWidth] = useState(0);
  const [pointed, setPointed] = useState<StationId | null>(null);
  const scale = width / VIEW.width;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ width: "100%", maxWidth, alignSelf: "center", aspectRatio: VIEW.width / VIEW.height }}>
      {width > 0 ? (
        <>
          <View aria-hidden>
            <Svg width={width} height={VIEW.height * scale} viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}>
              <Defs>
                <LinearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
                  {art.rubber.map((c, i) => (
                    <Stop key={c} offset={i / 2} stopColor={c} />
                  ))}
                </LinearGradient>
              </Defs>
              <Scene lit={lit} pointed={pointed} edge={colors.accent} />
              <Figure paint={`url(#${id})`} />
            </Svg>
          </View>
          {STATIONS.map((station) => {
            const area = tapArea(station);
            const count = exercisesAt(station.id).length;
            const point = () => setPointed(station.id);
            const leave = () => setPointed((now) => (now === station.id ? null : now));
            return (
              <Pressable
                key={station.id}
                accessibilityRole="link"
                accessibilityLabel={`${station.label}, ${count} exercises${lit?.includes(station.id) ? ", used in this routine" : ""}`}
                onHoverIn={point}
                onHoverOut={leave}
                onFocus={point}
                onBlur={leave}
                onPressIn={point}
                onPressOut={leave}
                onPress={() => router.push(`/equipment/${station.id}`)}
                style={{ position: "absolute", left: area.left * scale, top: area.top * scale, width: area.width * scale, height: area.height * scale, alignItems: "center" }}
              >
                {pointed === station.id ? (
                  <View style={s.label} pointerEvents="none">
                    <Text style={s.labelText} numberOfLines={1}>
                      {station.label}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => ({
  label: { position: "absolute", bottom: "100%", marginBottom: -space.sm, width: 170, alignItems: "center" },
  labelText: { ...font.small, color: colors.onAccent, fontWeight: "700", overflow: "hidden", paddingHorizontal: space.md, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.accent },
}));
