/** One exercise's max, volume and best set over the last two months. */
import { useState } from "react";
import { Pressable, View } from "react-native";
import { exerciseKind } from "../lib/exercises";
import { formatDate, formatNumber, formatSeconds, formatThousands, formatWeight, toDisplayWeight } from "../lib/format";
import { exerciseHistory, exerciseTrend, suggestNext, type Metric } from "../lib/stats";
import type { WorkoutSet } from "../lib/types";
import { useStore } from "../store";
import { colors, font, plate, radius, space, themedStyles } from "../theme";
import { Sparkline } from "./charts";
import { CountUp } from "./CountUp";
import { Text } from "./Text";

const TABS = {
  weight_reps: [["max", "Est. max"], ["volume", "Volume"], ["best", "Best set"]],
  reps: [["max", "Most reps"], ["volume", "Total reps"]],
  duration: [["max", "Longest"], ["volume", "Total time"]],
} as const satisfies Record<string, readonly (readonly [Metric, string])[]>;

/** @param plain without its own card, for inside one */
export function ExerciseTrend({ exerciseId, plain = false }: { exerciseId: string; plain?: boolean }) {
  const [metric, setMetric] = useState<Metric>("max");
  const workouts = useStore((s) => s.workouts);
  const unit = useStore((s) => s.profile.unit);
  const kind = exerciseKind(exerciseId);
  const trend = exerciseTrend(workouts, exerciseId, metric);
  const last = exerciseHistory(workouts, exerciseId)[0];
  const next = suggestNext(workouts, exerciseId);

  if (!trend) {
    return (
      <Text style={[font.small, { paddingHorizontal: space.sm }]}>
        {last ? `Not done in the last 2 months. Last on ${formatDate(last.workout.startedAt)}.` : "Your max, volume and best set show up here after the first time."}
      </Text>
    );
  }

  const amount = (n: number) => {
    if (kind === "reps") return `${n} reps`;
    if (kind === "duration") return formatSeconds(n);
    return metric === "max" ? formatWeight(n, unit) : `${formatThousands(toDisplayWeight(n, unit))} ${unit}`;
  };
  const set = (s: WorkoutSet) =>
    kind === "reps" ? `${s.reps ?? 0}` : kind === "duration" ? formatSeconds(s.seconds ?? 0) : `${formatNumber(toDisplayWeight(s.weightKg ?? 0, unit))} × ${s.reps ?? 0}`;
  const change = trend.change ?? 0;
  const lighter = !!next && next.weightKg < Math.max(...(last?.sets.map((x) => x.weightKg ?? 0) ?? [0]));

  return (
    <View style={[s.card, plain && s.plain]}>
      <View style={s.tabs}>
        {TABS[kind].map(([id, label]) => (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: metric === id }}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => setMetric(id)}
            style={[s.tab, metric === id && { backgroundColor: colors.accent }]}
          >
            <Text style={[s.tabText, metric === id && { color: colors.onAccent }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.head}>
        <CountUp style={s.value} value={trend.set ? set(trend.set) : amount(trend.value)} />
        {/* The best set's own change is weight × reps, which would look like kilos lifted. */}
        {metric !== "best" && change !== 0 ? (
          <Text style={[s.change, change > 0 && { color: colors.success }]}>
            {change > 0 ? "+" : "−"}
            {amount(Math.abs(change))}
          </Text>
        ) : null}
        <Text style={font.small}>2 months</Text>
      </View>
      {trend.points.length > 1 ? <Sparkline points={trend.points} /> : <Text style={font.small}>One more workout and you'll see a line here.</Text>}
      <View style={s.foot}>
        <Text style={[font.small, { flex: 1 }]} numberOfLines={1}>
          {last ? `Last: ${last.sets.map(set).join(", ")}` : ""}
        </Text>
        {next ? <Text style={[s.next, lighter && { color: colors.text }]}>{`Try ${formatWeight(next.weightKg, unit)} × ${next.reps}`}</Text> : null}
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  card: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.card },
  plain: { padding: 0, backgroundColor: "transparent" },
  tabs: { flexDirection: "row", gap: 6 },
  tab: { minHeight: 34, justifyContent: "center", paddingHorizontal: 14, borderRadius: radius.md },
  tabText: { fontSize: 13, fontWeight: "600", color: colors.textMuted },
  head: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: space.sm },
  value: { ...plate, fontSize: 54, lineHeight: 56, color: colors.text, fontVariant: ["tabular-nums"] },
  change: { fontSize: 15, fontWeight: "700", color: colors.textMuted, fontVariant: ["tabular-nums"] },
  foot: { flexDirection: "row", alignItems: "center", gap: space.md },
  next: { fontSize: 13, fontWeight: "700", color: colors.success },
}));
