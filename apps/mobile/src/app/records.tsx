/** Every PR, newest first. Progress shows only the last few. */
import { useMemo } from "react";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BackHeader } from "../components/BackHeader";
import { PrRow } from "../components/ProgressParts";
import { Empty, usePageStyle } from "../components/ui";
import { allPRs, groupPRs } from "../lib/stats";
import { useStore } from "../store";
import { colors, space } from "../theme";

export default function Records() {
  const insets = useSafeAreaInsets();
  const pageStyle = usePageStyle();
  const workouts = useStore((s) => s.workouts);
  const prs = useMemo(() => allPRs(workouts), [workouts]);
  const groups = useMemo(() => groupPRs(prs), [prs]);
  return (
    <View style={[{ flex: 1, backgroundColor: colors.bg }, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <BackHeader title="Personal records" hint={prs.length ? `${prs.length} so far` : undefined} home="/progress" />
      <FlatList
        data={groups}
        keyExtractor={(g) => `${g[0]!.workoutId} ${g[0]!.exerciseId}`}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 80 }}
        renderItem={({ item, index }) => <PrRow prs={item} first={index === 0} />}
        ListEmptyComponent={<Empty icon="trophy-outline" title="No PRs yet" body="The first time you do an exercise sets the number to beat. Beat it and it shows up here." />}
      />
    </View>
  );
}
