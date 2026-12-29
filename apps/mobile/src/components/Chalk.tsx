/** A mark that belongs in a gym: a chalk line under the page's main words. */
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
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
