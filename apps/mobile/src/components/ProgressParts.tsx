/** Parts that Progress, the pages behind it and the website's Home show. */
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import type { MuscleGroup } from "@inko/shared";
import { exerciseById, exerciseKind, MUSCLE_GROUPS, MUSCLE_LABEL } from "../lib/exercises";
import { formatDate, formatDuration, formatRelativeDay, formatSeconds, formatThousands, formatVolume, formatWeight, toDisplayWeight } from "../lib/format";
import { inTurn } from "../lib/drawIn";
import { workoutGoals } from "../lib/goals";
import {
  exerciseTrend,
  formatPR,
  groupPRs,
  PR_LABEL,
  weeklyTotals,
  workoutDurationSeconds,
  workoutSetCount,
  workoutsWhere,
  workoutVolume,
  type DoneExercise,
  type PersonalRecord,
} from "../lib/stats";
import type { Unit, Workout } from "../lib/types";
import { useStore } from "../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../theme";
import { BarChart } from "./charts";
import { EquipmentBadge } from "./ExerciseDemo";
import { MonthCalendar } from "./MonthCalendar";
import { Text } from "./Text";
import { Button, Icon } from "./ui";
import { useDrawIn } from "./useDrawIn";

/**
 * Eight weeks as bars, with a way to that week's workouts.
 *
 * @param muscle shows the sets for one muscle instead of the weight lifted. Weight
 * can't be compared between muscles, and core and cardio have none.
 */
export function WeekBars({ height, muscle }: { height?: number; muscle?: MuscleGroup }) {
  const router = useRouter();
  const workouts = useStore((st) => st.workouts);
  const unit = useStore((st) => st.profile.unit);
  const weeks = weeklyTotals(workouts, 8, new Date(), muscle);
  const open = (i: number) => {
    const week = weeks[i]!;
    // An empty week has nothing to show.
    if (week.workouts > 0) router.push({ pathname: "/history", params: { week: week.key, ...(muscle ? { muscle } : {}) } });
  };
  return (
    <BarChart
      height={height}
      values={weeks.map((w) => (muscle ? w.sets : toDisplayWeight(w.volumeKg, unit)))}
      labels={weeks.map((w) => `${w.weekStart.getDate()}/${w.weekStart.getMonth() + 1}`)}
      format={(n) => (muscle ? `${n} ${n === 1 ? "set" : "sets"}` : `${formatThousands(n)} ${unit}`)}
      onOpen={open}
      action={(i) => {
        const week = weeks[i]!;
        if (week.workouts === 0) return null;
        return (
          <Button
            small
            variant="ghost"
            label={week.workouts === 1 ? "See 1 workout" : `See ${week.workouts} workouts`}
            onPress={() => open(i)}
          />
        );
      }}
    />
  );
}

export function VolumeBars({ height }: { height?: number }) {
  return <WeekBars height={height} />;
}

/** The month, where a training day opens its workout, or the list if there were more that day. */
export function TrainingCalendar() {
  const router = useRouter();
  const open = (day: string) => {
    const found = workoutsWhere(useStore.getState().workouts, { day });
    if (found.length === 1) router.push(`/history/${found[0]!.id}`);
    else router.push({ pathname: "/history", params: { day } });
  };
  return <MonthCalendar onPressDay={open} />;
}

/** Sets per muscle. Each row opens the muscle's own page, also at 0: that's when people wonder what to do. */
export function MuscleBars({ sets }: { sets: Record<MuscleGroup, number> }) {
  const router = useRouter();
  const most = Math.max(1, ...Object.values(sets));
  const { ref, t } = useDrawIn(Object.values(sets).join());
  return (
    <View ref={ref}>
      {MUSCLE_GROUPS.map((m, i) => (
    <Pressable
      key={m}
      accessibilityRole="button"
      accessibilityLabel={`${MUSCLE_LABEL[m]}: ${sets[m]} sets`}
      onPress={() => router.push(`/muscle/${m}`)}
      style={({ pressed }) => [s.muscle, pressed && s.pressed]}
    >
      <Text style={[font.small, { width: 80, color: colors.text }]}>{MUSCLE_LABEL[m]}</Text>
      <View style={s.track}>
        <View style={[s.fill, { width: `${(sets[m] / most) * 100 * inTurn(t, i, MUSCLE_GROUPS.length)}%`, backgroundColor: muscleColors[m] }]} />
      </View>
      <Text style={[font.small, font.number, { width: 32, textAlign: "right" }]}>{sets[m]}</Text>
      <Icon name="chevron-forward" size={14} color={colors.textMuted} />
    </Pressable>
      ))}
    </View>
  );
}

/** How one workout's sets were shared between the muscles. Each bar is its part of the whole workout. */
export function MuscleSplit({ sets }: { sets: (readonly [MuscleGroup, number])[] }) {
  const all = Math.max(1, sets.reduce((n, [, count]) => n + count, 0));
  const { ref, t } = useDrawIn(sets.join());
  return (
    <View ref={ref} style={{ gap: space.sm }}>
      {sets.map(([m, n], i) => (
        <View key={m} style={s.split}>
          <Text style={[font.small, { width: 80, color: colors.text }]}>{MUSCLE_LABEL[m]}</Text>
          <View style={s.track}>
            <View style={[s.fill, { width: `${(n / all) * 100 * inTurn(t, i, sets.length)}%`, backgroundColor: muscleColors[m] }]} />
          </View>
          <Text style={[font.small, font.number, { width: 52, textAlign: "right" }]}>
            {n} {n === 1 ? "set" : "sets"}
          </Text>
        </View>
      ))}
    </View>
  );
}

const TREND_NAME = { weight_reps: "Est. max", reps: "Most reps", duration: "Longest" } as const;

function trendText(exerciseId: string, n: number, unit: Unit): string {
  const kind = exerciseKind(exerciseId);
  return kind === "reps" ? `${n} reps` : kind === "duration" ? formatSeconds(n) : formatWeight(n, unit);
}

/** Exercises with their best of the last two months, and whether it's going up. */
export function LiftList({ lifts }: { lifts: DoneExercise[] }) {
  const router = useRouter();
  const workouts = useStore((st) => st.workouts);
  const unit = useStore((st) => st.profile.unit);
  return lifts.map(({ exerciseId, workouts: times, lastAt }, i) => {
    const trend = exerciseTrend(workouts, exerciseId, "max");
    const change = trend?.change ?? null;
    return (
      <Pressable
        key={exerciseId}
        accessibilityRole="button"
        onPress={() => router.push(`/exercise/${exerciseId}`)}
        style={({ pressed }) => [s.row, i > 0 && s.line, pressed && s.pressed]}
      >
        <EquipmentBadge exerciseId={exerciseId} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={font.body} numberOfLines={1}>
            {exerciseById(exerciseId).name}
          </Text>
          <Text style={font.small}>
            {trend ? TREND_NAME[exerciseKind(exerciseId)] : `Last on ${formatDate(lastAt)}`} · {times} {times === 1 ? "workout" : "workouts"}
          </Text>
        </View>
        {trend ? (
          <View style={{ alignItems: "flex-end" }}>
            <Text style={[font.body, font.number, { fontWeight: "700" }]}>{trendText(exerciseId, trend.value, unit)}</Text>
            {change === null ? null : (
              <Text style={[font.small, font.number, change > 0 && { color: colors.success }]}>
                {change === 0 ? "No change" : `${change > 0 ? "+" : "−"}${trendText(exerciseId, Math.abs(change), unit)}`}
              </Text>
            )}
          </View>
        ) : null}
        <Icon name="chevron-forward" size={14} color={colors.textMuted} />
      </Pressable>
    );
  });
}

/** One exercise's PRs from one workout. */
export function PrRow({ prs, first }: { prs: PersonalRecord[]; first?: boolean }) {
  const router = useRouter();
  const unit = useStore((st) => st.profile.unit);
  const { exerciseId, at } = prs[0]!;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/exercise/${exerciseId}`)}
      style={({ pressed }) => [s.row, !first && s.line, pressed && s.pressed]}
    >
      <Icon name="trophy-outline" size={18} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={font.body} numberOfLines={1}>
          {exerciseById(exerciseId).name}
        </Text>
        <Text style={font.small}>{prs.map((pr) => `${PR_LABEL[pr.kind]} ${formatPR(pr, unit)}`).join(" · ")}</Text>
      </View>
      <Text style={font.small}>{formatRelativeDay(at)}</Text>
    </Pressable>
  );
}

export function PrList({ prs }: { prs: PersonalRecord[] }) {
  if (prs.length === 0) return <Text style={font.small}>Beat a number from an earlier workout and it shows up here.</Text>;
  return groupPRs(prs)
    .slice(0, 5)
    .map((group, i) => <PrRow key={`${group[0]!.workoutId} ${group[0]!.exerciseId}`} prs={group} first={i === 0} />);
}

/** How many PRs each workout had. Counted once, not again for every row. */
export function prCounts(prs: PersonalRecord[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const pr of prs) counts.set(pr.workoutId, (counts.get(pr.workoutId) ?? 0) + 1);
  return counts;
}

/** The names of the columns of `HistoryRow`. */
export function HistoryHead() {
  return (
    <View role="row" style={s.tr}>
      {["Workout", "Date", "Time", "Volume", "Sets", "Goals", "PRs"].map((h, i) => (
        <Text key={h} role="columnheader" style={[font.small, i === 0 ? s.tdName : i === 1 ? s.tdDate : s.td]}>
          {h}
        </Text>
      ))}
    </View>
  );
}

/** One past workout on one line. For screens wide enough for a table. */
export function HistoryRow({ workout: w, prs }: { workout: Workout; prs: number }) {
  const router = useRouter();
  const unit = useStore((st) => st.profile.unit);
  const goals = workoutGoals(w);
  const cells = [
    formatDate(w.startedAt),
    formatDuration(workoutDurationSeconds(w)),
    formatVolume(workoutVolume(w), unit),
    String(workoutSetCount(w)),
    goals ? `${goals.met}/${goals.planned}` : "–",
    prs ? String(prs) : "–",
  ];
  return (
    <Pressable role="row" onPress={() => router.push(`/history/${w.id}`)} style={({ pressed }) => [s.tr, s.line, pressed && s.pressed]}>
      <Text role="cell" style={[font.body, s.tdName, { fontWeight: "600" }]} numberOfLines={1}>
        {w.name}
      </Text>
      {cells.map((c, i) => (
        <Text key={i} role="cell" style={[font.body, font.number, i === 0 ? s.tdDate : s.td, i === 5 && prs > 0 && { color: colors.accent, fontWeight: "700" }]} numberOfLines={1}>
          {c}
        </Text>
      ))}
    </Pressable>
  );
}

const s = themedStyles(() => ({
  muscle: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.sm },
  pressed: { opacity: 0.6 },
  split: { flexDirection: "row", alignItems: "center", gap: space.sm },
  track: { flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: colors.cardRaised, overflow: "hidden" },
  fill: { height: 8, borderRadius: radius.pill },
  row: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm },
  tr: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.md },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  td: { flex: 1 },
  tdName: { flex: 1.6 },
  /** "Wed, 23 Dec" was cut off on a tablet. */
  tdDate: { flex: 1.5 },
}));
