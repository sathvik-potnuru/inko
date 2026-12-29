/** Inko's cat: our own character, drawn as SVG. It waves, blinks, swings its tail, and moves its mouth while it talks. */
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from "react-native-svg";
import { mouthAt } from "../lib/greeter";
import { equipmentArt as art, scene } from "../theme";

const FUR = scene.ball;
const BRONZE = art.bronze[1];
const LINE = art.bronze[2];

interface Props {
  size: number;
  /** Milliseconds since it came. 0 is a still picture. */
  ms: number;
  /** Milliseconds since it began to talk, or null when it's quiet. */
  talking: number | null;
  waving: boolean;
}

export function GymCat({ size, ms, talking, waving }: Props) {
  const s = ms / 1000;
  const mouth = talking === null ? 0 : mouthAt(talking);
  // A blink every three seconds or so, closing and opening in a sixth of a second.
  const blink = s % 3.1 > 2.94 ? 0.1 : 1;
  const breath = Math.sin(s * 2.4) * 1.2;
  const tilt = talking === null ? Math.sin(s * 1.3) * 1.5 : Math.sin(s * 5) * 3;
  const tail = Math.sin(s * 2.2) * 9;
  const wave = waving ? Math.sin(s * 11) * 17 : 0;
  const ear = s % 4.3 > 4.1 ? -7 : 0;
  const outline = { stroke: LINE, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <Svg width={size} height={size * 1.1} viewBox="0 0 200 220">
      <Ellipse cx={100} cy={211} rx={56} ry={6} fill={LINE} opacity={0.25} />
      <G transform={`rotate(${tail} 134 192)`}>
        <Path d="M132 194C166 198 178 172 168 150" fill="none" stroke={LINE} strokeWidth={19} strokeLinecap="round" />
        <Path d="M132 194C166 198 178 172 168 150" fill="none" stroke={FUR} strokeWidth={13} strokeLinecap="round" />
        <Path d="M170 163C171 158 170 154 168 150" fill="none" stroke={BRONZE} strokeWidth={13} strokeLinecap="round" />
      </G>

      {/* Feet and body, in a gym vest */}
      <Ellipse cx={80} cy={203} rx={19} ry={9} fill={FUR} {...outline} />
      <Ellipse cx={120} cy={203} rx={19} ry={9} fill={FUR} {...outline} />
      <Path d={`M64 200C56 ${168 - breath} 68 134 100 134S144 ${168 - breath} 136 200Z`} fill={FUR} {...outline} />
      <Path d={`M65 191C62 ${168 - breath} 70 146 80 140Q100 156 120 140C130 146 138 ${168 - breath} 135 191Q100 201 65 191Z`} fill={art.rubber[2]} {...outline} />
      <SvgText x={100} y={184} fontSize={26} fontWeight="800" fontFamily="NotoSans_800ExtraBold, sans-serif" textAnchor="middle" fill={FUR}>
        i
      </SvgText>

      {/* The arm at rest, on its hip */}
      <Path d="M70 150C50 158 48 176 64 180" fill="none" stroke={LINE} strokeWidth={19} strokeLinecap="round" />
      <Path d="M70 150C50 158 48 176 64 180" fill="none" stroke={FUR} strokeWidth={13} strokeLinecap="round" />

      {/* The arm that waves. Behind the head, so the paw comes out beside the ear. */}
      <G transform={waving ? `rotate(${wave} 132 152)` : undefined}>
        <Path d={waving ? "M130 152C150 148 166 132 172 108" : "M130 150C150 158 152 176 136 180"} fill="none" stroke={LINE} strokeWidth={19} strokeLinecap="round" />
        <Path d={waving ? "M130 152C150 148 166 132 172 108" : "M130 150C150 158 152 176 136 180"} fill="none" stroke={FUR} strokeWidth={13} strokeLinecap="round" />
        {waving ? (
          <>
            <Circle cx={173} cy={101} r={14} fill={FUR} {...outline} />
            <Ellipse cx={173} cy={105} rx={5.5} ry={4.5} fill={BRONZE} />
            {[-7, 0, 7].map((x) => (
              <Circle key={x} cx={173 + x} cy={96 - (x ? 0 : 2)} r={2.4} fill={BRONZE} />
            ))}
          </>
        ) : null}
      </G>

      <G transform={`translate(0 ${-breath}) rotate(${tilt} 100 134)`}>
        <G transform={`rotate(${ear} 62 50)`}>
          <Path d="M46 66L44 18Q46 12 52 16L86 38Z" fill={FUR} {...outline} />
          <Path d="M54 50L53 29L70 40Z" fill={BRONZE} />
        </G>
        <Path d="M154 66L156 18Q154 12 148 16L114 38Z" fill={FUR} {...outline} />
        <Path d="M146 50L147 29L130 40Z" fill={BRONZE} />
        <Path d="M100 32C142 32 162 56 162 86S138 138 100 138 38 116 38 86 58 32 100 32Z" fill={FUR} {...outline} />
        {/* Stripes on the cheeks */}
        <Path d="M40 92L54 94M43 106L56 104M160 92L146 94M157 106L144 104" stroke={BRONZE} strokeWidth={4} strokeLinecap="round" />
        {/* Headband */}
        <Path d="M45 62Q100 34 155 62L159 74Q100 46 41 74Z" fill={art.rubber[2]} {...outline} />
        <Path d="M92 52Q100 50 108 52" stroke={FUR} strokeWidth={3} strokeLinecap="round" fill="none" />

        {[76, 124].map((x) => (
          <G key={x} transform={`translate(${x} 88) scale(1 ${blink})`}>
            <Ellipse cx={0} cy={0} rx={11} ry={13} fill={scene.bg} />
            <Circle cx={3.5} cy={-5} r={4} fill={scene.shine} />
            <Circle cx={-4} cy={5} r={2} fill={scene.shine} />
          </G>
        ))}
        <Path d="M94 103H106L100 109Z" fill={BRONZE} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
        {mouth > 0.08 ? (
          <>
            <Path d={`M86 113Q100 117 114 113Q${113} ${116 + mouth * 17} 100 ${117 + mouth * 17}T86 113Z`} fill={art.bronze[2]} stroke={LINE} strokeWidth={2.5} strokeLinejoin="round" />
            <Ellipse cx={100} cy={114 + mouth * 14} rx={6} ry={mouth * 4} fill="#E58B7B" />
          </>
        ) : (
          <Path d="M86 113Q93 121 100 114Q107 121 114 113" fill="none" stroke={LINE} strokeWidth={3} strokeLinecap="round" />
        )}
        <Path d="M30 98L18 95M31 108L19 111M170 98L182 95M169 108L181 111" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
      </G>
    </Svg>
  );
}
