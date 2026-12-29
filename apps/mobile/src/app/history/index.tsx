/**
 * Every past workout, by month. Opened with ?day= or ?week= (from the calendar and
 * the weekly chart) it shows only those, and ?muscle= starts with that muscle chosen.
 */
import type { MuscleGroup } from "@inko/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, SectionList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BackHeader } from "../../components/BackHeader";
import { HistoryHead, HistoryRow, prCounts } from "../../components/ProgressParts";
import { Text } from "../../components/Text";
import { Button, Chip, Empty, usePageStyle } from "../../components/ui";
import { WorkoutCard } from "../../components/WorkoutCard";
import { MUSCLE_GROUPS, MUSCLE_LABEL } from "../../lib/exercises";
import { formatDate, monthName } from "../../lib/format";
import { useLayout } from "../../lib/layout";
import { allPRs, dayKey, workoutsWhere } from "../../lib/stats";
import type { Workout } from "../../lib/types";
import { useStore } from "../../store";
import { colors, font, muscleColors, space, themedStyles } from "../../theme";

/** Workouts under their month, in the order they came. */
function byMonth(workouts: Workout[]): { title: string; data: Workout[] }[] {
  const months: { title: string; data: Workout[] }[] = [];
  for (const w of workouts) {
    // The training day, so a workout after midnight on the 31st stays in its month.
    const [year, month] = dayKey(w.startedAt).split("-");
    const title = `${monthName(Number(month) - 1)} ${year}`;
    if (months.at(-1)?.title === title) months.at(-1)!.data.push(w);
    else months.push({ title, data: [w] });
  }
  return months;
}

export default function History() {
  const { day, week, muscle: first } = useLocalSearchParams<{ day?: string; week?: string; muscle?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pageStyle = usePageStyle();
  const layout = useLayout();
  const table = layout === "medium" || layout === "wide";
  const workouts = useStore((s) => s.workouts);
  const [muscle, setMuscle] = useState<MuscleGroup | null>(MUSCLE_GROUPS.find((m) => m === first) ?? null);

  const found = useMemo(() => workoutsWhere(workouts, { day, week, muscle: muscle ?? undefined }), [workouts, day, week, muscle]);
  const months = useMemo(() => byMonth(found), [found]);
  const prs = useMemo(() => prCounts(table ? allPRs(workouts) : []), [workouts, table]);
  const title = day ? formatDate(`${day}T12:00:00`) : week ? `Week of ${formatDate(`${week}T12:00:00`)}` : "Past workouts";

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <BackHeader title={title} hint={`${found.length} ${found.length === 1 ? "workout" : "workouts"}`} home="/progress" />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          <Chip label="All" active={muscle === null} onPress={() => setMuscle(null)} />
          {MUSCLE_GROUPS.map((m) => (
            <Chip key={m} label={MUSCLE_LABEL[m]} active={muscle === m} onPress={() => setMuscle(muscle === m ? null : m)} color={muscleColors[m]} />
          ))}
        </ScrollView>
      </View>
      <SectionList
        sections={months}
        keyExtractor={(w) => w.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 80 }}
        ListHeaderComponent={table && found.length ? <HistoryHead /> : undefined}
        renderSectionHeader={({ section }) => (
          <View style={s.month}>
            <Text style={font.heading}>{section.title}</Text>
            {/* A day or a week can be part of a month, so its count would mislead. */}
            {day || week ? null : <Text style={font.small}>{section.data.length}</Text>}
          </View>
        )}
        renderItem={({ item }) => (table ? <HistoryRow workout={item} prs={prs.get(item.id) ?? 0} /> : <WorkoutCard workout={item} />)}
        ListEmptyComponent={
          <Empty
            icon="barbell-outline"
            title={muscle ? `No ${MUSCLE_LABEL[muscle].toLowerCase()} workouts here` : "No workouts here"}
            body={workouts.length ? "Try another muscle, or look at all of them." : "Finish a workout and it shows up here."}
          />
        }
        ListFooterComponent={
          day || week ? (
            <Button label="See all past workouts" variant="outline" style={{ marginTop: space.md }} onPress={() => router.setParams({ day: undefined, week: undefined })} />
          ) : undefined
        }
      />
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  chips: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  month: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.lg, marginBottom: space.md },
}));
