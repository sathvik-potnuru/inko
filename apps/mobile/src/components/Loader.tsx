/**
 * Inko is loading: plates slide onto a bar, again and again. For whole pages. Small
 * waits inside a button keep the usual spinner, because a barbell can't be read that small.
 */
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { loadingMs } from "../lib/barMotion";
import { useReducedMotion } from "../lib/platform";
import { colors, enamel } from "../theme";
import { Bar } from "./Barbell";

const PLATES = [enamel.chest!, enamel.back!, enamel.legs!].map((paint, i) => ({ key: paint, paint, size: 1 - i * 0.16 }));
/** The full bar rests for a moment before it starts again. */
const ROUND_MS = loadingMs(PLATES.length) + 300;

export function Loader({ width = 168 }: { width?: number }) {
  const calm = useReducedMotion();
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (calm !== false) return;
    let start = 0;
    let frame = requestAnimationFrame(function tick(now) {
      start ||= now;
      setMs((now - start) % ROUND_MS);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [calm]);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading" style={{ alignItems: "center", paddingVertical: 12 }}>
      {calm ? <ActivityIndicator color={colors.accent} /> : <Bar plates={PLATES} width={width} height={56} thick={13} ms={ms} />}
    </View>
  );
}
