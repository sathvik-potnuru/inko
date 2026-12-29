/** Simple charts drawn with SVG, sized to their container. Each draws itself when it's scrolled into view. */
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { Text } from "./Text";
import Svg, { Circle, Line, Polyline, Rect } from "react-native-svg";
import { inTurn, lineUpTo, settle } from "../lib/drawIn";
import { colors, font } from "../theme";
import { useDrawIn, useGlide } from "./useDrawIn";

function useWidth() {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  return { width, onLayout };
}

/** A progress ring, like the weekly goal on Home. */
export function Ring({ value, max, size = 76, stroke = 8, label }: { value: number; max: number; size?: number; stroke?: number; label: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const { ref, value: done } = useGlide(Math.min(1, max > 0 ? value / max : 0));
  return (
    <View ref={ref} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
        {done > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.accent}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${c * done} ${c}`}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <Text style={{ fontSize: Math.round(size / 4.2), fontWeight: "800", color: colors.text }}>{label}</Text>
    </View>
  );
}

/** A ring split into parts, largest first. The names and numbers go beside it. */
export function Donut({ parts, size = 132, stroke = 18 }: { parts: { value: number; color: string }[]; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = parts.reduce((n, p) => n + p.value, 0);
  const gap = parts.length > 1 ? 3 : 0;
  let from = 0;
  const { ref, t } = useDrawIn(parts.map((p) => p.value).join());
  const drawn = settle(t) * c;
  return (
    <View ref={ref} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        {parts.map((p, i) => {
          const length = (p.value / total) * c;
          const start = from;
          from += length;
          // One sweep around the ring, from part to part.
          const shown = Math.min(Math.max(1, length - gap), drawn - start);
          if (shown <= 0) return null;
          return (
            <Circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={p.color}
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${shown} ${c}`}
              strokeDashoffset={-start}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          );
        })}
      </Svg>
      <Text style={{ fontSize: 26, lineHeight: 32, fontWeight: "800", color: colors.text }}>{Math.round(total * settle(t))}</Text>
      <Text style={font.tiny}>sets</Text>
    </View>
  );
}

/**
 * Bars for weekly totals, the current week last.
 *
 * Pressing the bar whose number is showing opens it. Any other bar shows its number
 * first. So a mouse needs one click, because pointing already shows the number, and a
 * finger can still read an older week without leaving the page.
 *
 * @param onOpen opens the week of a bar
 * @param action something to press for the week that's shown, beside its number
 */
export function BarChart({
  values,
  labels,
  height = 120,
  format,
  action,
  onOpen,
  start,
}: {
  values: number[];
  labels: string[];
  height?: number;
  format: (n: number) => string;
  action?: (index: number) => ReactNode;
  onOpen?: (index: number) => void;
  /** The bar to show first. */
  start?: number;
}) {
  const { width, onLayout } = useWidth();
  const { ref, t } = useDrawIn(values.join());
  const max = Math.max(1, ...values);
  const gap = 8;
  const barWidth = values.length ? (width - gap * (values.length - 1)) / values.length : 0;
  const last = values.length - 1;
  /** The bar being pointed at on the website. */
  const [over, setOver] = useState<number | null>(null);
  /** The bar reached with the Tab key. Kept apart from `over`, because a finger's tap also gives focus, before the press. */
  const [focused, setFocused] = useState<number | null>(null);
  /** The bar that was tapped. It stays chosen, so its action can be reached. */
  const [picked, setPicked] = useState<number | null>(null);
  // On a Monday this week is still empty, and "0 kg" was the first thing people read.
  const first = !values[last] && values[last - 1] ? last - 1 : last;
  const ready = over ?? picked ?? start ?? first;
  const shown = over ?? focused ?? picked ?? start ?? first;
  const press = (i: number) => {
    setPicked(i);
    if (i === ready) onOpen?.(i);
  };
  const week = (i: number) => (i === last ? "This week" : i === last - 1 ? "Last week" : `Week of ${labels[i]}`);
  return (
    <View ref={ref} onLayout={onLayout}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: action ? 36 : undefined, marginBottom: 8 }}>
        <Text style={[font.small, { flexShrink: 1 }]}>
          {week(shown)}: {format(values[shown] ?? 0)}
        </Text>
        {action?.(shown)}
      </View>
      {width > 0 ? (
        <View>
          <Svg width={width} height={height}>
            {values.map((v, i) => {
              const h = Math.max(v > 0 ? 4 : 2, (v / max) * (height - 4) * inTurn(t, i, values.length));
              return (
                <Rect
                  key={i}
                  x={i * (barWidth + gap)}
                  y={height - h}
                  width={barWidth}
                  height={h}
                  rx={4}
                  fill={i === shown ? colors.accent : v > 0 ? colors.chartPast : colors.border}
                />
              );
            })}
          </Svg>
          <View style={[StyleSheet.absoluteFill, { flexDirection: "row", gap }]}>
            {values.map((v, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`${week(i)}: ${format(v)}`}
                onHoverIn={() => setOver(i)}
                onHoverOut={() => setOver(null)}
                onFocus={() => setFocused(i)}
                onBlur={() => setFocused(null)}
                onPress={() => press(i)}
                style={{ flex: 1 }}
              />
            ))}
          </View>
        </View>
      ) : (
        <View style={{ height }} />
      )}
      <View style={{ flexDirection: "row", gap }}>
        {labels.map((l, i) => (
          <Text key={i} style={[font.tiny, { flex: 1, textAlign: "center", marginTop: 4 }]}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** A line with dots, oldest point on the left. */
export function LineChart({ points, height = 140, format }: { points: number[]; height?: number; format: (n: number) => string }) {
  const { width, onLayout } = useWidth();
  const { ref, t } = useDrawIn(points.join());
  if (points.length === 0) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const pad = 8;
  const span = max - min || 1;
  const x = (i: number) => (points.length === 1 ? width / 2 : pad + (i * (width - pad * 2)) / (points.length - 1));
  const y = (v: number) => pad + (1 - (v - min) / span) * (height - pad * 2);
  return (
    <View ref={ref} onLayout={onLayout}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
        <Text style={font.tiny}>Low {format(min)}</Text>
        <Text style={font.tiny}>High {format(max)}</Text>
      </View>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={y(max)} y2={y(max)} stroke={colors.border} strokeDasharray="4 4" />
          <Line x1={0} x2={width} y1={y(min)} y2={y(min)} stroke={colors.border} strokeDasharray="4 4" />
          <Polyline points={lineUpTo(points.map((p, i) => [x(i), y(p)] as const), settle(t)).join(" ")} fill="none" stroke={colors.accent} strokeWidth={2.5} />
          {points.map((p, i) => {
            // Each point grows as the line reaches it.
            const reached = Math.min(1, Math.max(0, settle(t) * (points.length - 1) - i + 1));
            return reached > 0 ? <Circle key={i} cx={x(i)} cy={y(p)} r={(i === points.length - 1 ? 5 : 3.5) * reached} fill={colors.accent} /> : null;
          })}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
    </View>
  );
}

/** A plain line with a dot on the latest point: green, or `plain` for numbers that aren't good or bad, like body weight. No axes: the number above it says the rest. */
export function Sparkline({ points, height = 72, plain }: { points: number[]; height?: number; plain?: boolean }) {
  const { width, onLayout } = useWidth();
  const { ref, t } = useDrawIn(points.join(), 1300);
  const min = Math.min(...points);
  const span = Math.max(...points) - min;
  const pad = 7;
  const x = (i: number) => pad + (i * (width - pad * 2)) / Math.max(1, points.length - 1);
  const y = (v: number) => (span === 0 ? height / 2 : pad + (1 - (v - min) / span) * (height - pad * 2));
  // The point travels along the line, which grows behind it. Once there, a ring leaves it and fades.
  const line = lineUpTo(points.map((p, i) => [x(i), y(p)] as const), settle(t / 0.8));
  const [tipX, tipY] = line.at(-1)!;
  const ring = Math.max(0, (t - 0.8) / 0.2);
  const dot = plain ? colors.accent : colors.success;
  return (
    <View ref={ref} onLayout={onLayout} style={{ height }}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Polyline
            points={line.join(" ")}
            fill="none"
            stroke={colors.accent}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {ring > 0 && ring < 1 ? <Circle cx={tipX} cy={tipY} r={6 + ring * 12} fill={dot} opacity={0.4 * (1 - ring)} /> : null}
          <Circle cx={tipX} cy={tipY} r={6} fill={dot} />
        </Svg>
      ) : null}
    </View>
  );
}
