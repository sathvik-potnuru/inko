/** A thin bar that fills to its share when it's scrolled into view, and glides on when the number changes. */
import { View } from "react-native";
import { colors, themedStyles } from "../theme";
import { useGlide } from "./useDrawIn";

/** @param share how full it is, from 0 to 1. More than 1 is shown as full. */
export function GlideBar({ share, color }: { share: number; color: string }) {
  const { ref, value } = useGlide(Math.min(1, Math.max(0, share)));
  return (
    <View ref={ref} style={s.track}>
      <View style={[s.fill, { width: `${value * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

const s = themedStyles(() => ({
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
}));
