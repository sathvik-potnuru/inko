import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { useColors } from "../theme";

/** Inko: a smiling ivory face under a dumbbell. */
export function Mascot({ size = 96 }: { size?: number }) {
  const { text } = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" aria-label="Inko">
      <G fill={text}>
        <Rect x="20" y="17" width="80" height="7" rx="3.5" />
        <Rect x="14" y="6" width="12" height="29" rx="5" />
        <Rect x="94" y="6" width="12" height="29" rx="5" />
        <Rect x="5" y="12" width="8" height="17" rx="4" />
        <Rect x="107" y="12" width="8" height="17" rx="4" />
      </G>
      <Path d="M27 62 Q14 46 26 24 M93 62 Q106 46 94 24" stroke={text} strokeWidth="6" strokeLinecap="round" fill="none" />
      <Circle cx="60" cy="74" r="38" fill="#F2E2C0" stroke="#0D0D0F" strokeWidth="5" />
      <Circle cx="46" cy="69" r="5" fill="#0D0D0F" />
      <Circle cx="74" cy="69" r="5" fill="#0D0D0F" />
      <Path d="M43 83 Q60 101 77 83" stroke="#0D0D0F" strokeWidth="5" strokeLinecap="round" fill="none" />
    </Svg>
  );
}
