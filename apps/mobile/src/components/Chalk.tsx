/** Marks that belong in a gym: a chalk line under the page's main words, and a weight plate drawn in fine rings. */
import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, Path } from "react-native-svg";
import { colors } from "../theme";

/** Two quick strokes, like someone underlining a record on the board. Not a straight line, on purpose. */
export function ChalkLine({ width = 190, color = colors.accent }: { width?: number; color?: string }) {
  return (
    <View aria-hidden style={{ marginTop: -2 }}>
      <Svg width={width} height={14} viewBox="0 0 190 14">
        <Path d="M2 6.2C38 3.4 92 2.2 187 3.6c1.4.1 1.3 1.7-.1 1.8C120 4.6 62 6.4 3 9.2 1 9.3 .4 6.4 2 6.2Z" fill={color} />
        <Path d="M46 11.2c36-2.6 78-3.6 118-3.2 1.2.1 1.2 1.3 0 1.400-40 .2-80 1.600-117 4-1.800.1-2.400-2-1-2.200Z" fill={color} opacity={0.75} />
      </Svg>
    </View>
  );
}

const RINGS = Array.from({ length: 22 }, (_, i) => 58 + i * 6);
/** Each ring waves a little, and the waves turn from ring to ring, so they cross like the engraving on a medal. */
function wave(r: number, turn: number): string {
  const points: string[] = [];
  for (let i = 0; i <= 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    const d = r + Math.sin(a * 18 + turn) * 5;
    points.push(`${(200 + Math.cos(a) * d).toFixed(1)} ${(200 + Math.sin(a) * d).toFixed(1)}`);
  }
  return `M${points.join("L")}Z`;
}
const WAVES = RINGS.map((r, i) => wave(r, i * 0.55));

/** Decoration behind a page's empty part. It fills its parent's bottom right corner and can't be pressed. */
export function PlateLines({ size = 420, color = colors.accent, opacity = 0.2 }: { size?: number; color?: string; opacity?: number }) {
  const id = `p${useId().replace(/\W/g, "")}`;
  return (
    <View aria-hidden pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <View style={{ position: "absolute", right: -size * 0.36, bottom: -size * 0.36, opacity }}>
        <Svg width={size} height={size} viewBox="0 0 400 400">
          <Defs>
            <ClipPath id={id}>
              <Circle cx={200} cy={200} r={196} />
            </ClipPath>
          </Defs>
          <G clipPath={`url(#${id})`} fill="none" stroke={color} strokeWidth={0.8}>
            {WAVES.map((d, i) => (
              <Path key={i} d={d} />
            ))}
          </G>
          <Circle cx={200} cy={200} r={196} fill="none" stroke={color} strokeWidth={2} />
          <Circle cx={200} cy={200} r={46} fill="none" stroke={color} strokeWidth={2} />
          <Circle cx={200} cy={200} r={22} fill="none" stroke={color} strokeWidth={2} />
        </Svg>
      </View>
    </View>
  );
}
