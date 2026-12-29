/** A number that counts up when it's scrolled into view. A screen reader gets the real one from the start. */
import { View, type StyleProp, type TextStyle } from "react-native";
import { countTo, settle } from "../lib/drawIn";
import { Text } from "./Text";
import { useDrawIn } from "./useDrawIn";

export function CountUp({ value, style }: { value: string; style?: StyleProp<TextStyle> }) {
  const { ref, t } = useDrawIn(value, 900);
  return (
    <View ref={ref} accessible accessibilityLabel={value} role="img">
      {/* The finished number keeps its place from the start, so nothing around it moves while this counts. */}
      <Text style={[style, t < 1 && { opacity: 0 }]}>{value}</Text>
      {t < 1 ? (
        <Text style={[style, { position: "absolute", left: 0, right: -24 }]} numberOfLines={1}>
          {countTo(value, settle(t))}
        </Text>
      ) : null}
    </View>
  );
}
