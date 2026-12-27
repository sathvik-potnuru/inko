/** One piece from the gym on Train: how to use it, what it's good for, and its exercises. */
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EquipmentBadge, ExerciseDemo } from "../../components/ExerciseDemo";
import { InjuryBadge } from "../../components/InjuryBadge";
import { Text } from "../../components/Text";
import { Icon, IconButton, usePageStyle } from "../../components/ui";
import { Cell, Grid, Section } from "../../components/web/Grid";
import { GUIDES } from "../../lib/equipmentGuide";
import { exerciseById, MUSCLE_LABEL } from "../../lib/exercises";
import { exercisesAt, stationById } from "../../lib/gymFloor";
import { useLayout } from "../../lib/layout";
import { useStore } from "../../store";
import { colors, font, radius, space, themedStyles } from "../../theme";

export default function EquipmentPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const pageStyle = usePageStyle();
  const [width, setWidth] = useState(0);
  useStore((s) => s.customExercises);
  const station = stationById(id);
  if (!station) return <Redirect href="/train" />;
  const guide = GUIDES[station.id];
  const columns = layout === "wide" ? 3 : layout === "medium" ? 2 : 1;

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/train"))} size={24} color={colors.text} />
        <Text style={[font.heading, { flex: 1 }]} accessibilityRole="header">
          {station.label}
        </Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 80 }}>
        <Grid>
          <Cell wide={5}>
            <View style={s.demo} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
              {width > 0 ? <ExerciseDemo exerciseId={guide.demo} width={width} /> : null}
              <Text style={[font.small, { textAlign: "center", padding: space.md }]}>{exerciseById(guide.demo).name}</Text>
            </View>
          </Cell>
          <Cell wide={7}>
            <Section title="How to use it" bare>
              <View style={s.list}>
                {guide.use.map((line, i) => (
                  <View key={line} style={s.line}>
                    <Text style={s.number}>{i + 1}</Text>
                    <Text style={s.words}>{line}</Text>
                  </View>
                ))}
              </View>
            </Section>
            <Section title="Good for" bare>
              <View style={s.list}>
                {guide.goodFor.map((line) => (
                  <View key={line} style={s.line}>
                    <View style={s.mark}>
                      <Icon name="checkmark" size={18} color={colors.accent} />
                    </View>
                    <Text style={s.words}>{line}</Text>
                  </View>
                ))}
              </View>
            </Section>
          </Cell>
          <Cell wide={12}>
            <Section title="Exercises" bare>
              <View style={s.exercises}>
                {exercisesAt(station.id).map((e) => (
                  <Pressable key={e.id} accessibilityRole="link" onPress={() => router.push(`/exercise/${e.id}`)} style={({ pressed }) => [s.row, { width: `${100 / columns}%` }, pressed && { opacity: 0.7 }]}>
                    <EquipmentBadge exerciseId={e.id} />
                    <View style={{ flex: 1 }}>
                      <Text style={font.body}>{e.name}</Text>
                      <Text style={font.small}>{MUSCLE_LABEL[e.muscleGroup]}</Text>
                    </View>
                    <InjuryBadge exerciseId={e.id} inRow />
                    <Icon name="chevron-forward" size={18} color={colors.textFaint} />
                  </Pressable>
                ))}
              </View>
            </Section>
          </Cell>
        </Grid>
        <Text style={[font.small, { marginTop: space.lg }]}>General guidance. If you're new to a machine, ask your gym's trainer to set it up with you.</Text>
      </ScrollView>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  demo: { width: "100%", maxWidth: 460, alignSelf: "center", borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.card },
  list: { gap: space.md },
  line: { flexDirection: "row", gap: space.md },
  number: { width: 20, color: colors.accent, fontSize: 16, lineHeight: 23, fontWeight: "800", textAlign: "center" },
  mark: { width: 20, height: 23, alignItems: "center", justifyContent: "center" },
  words: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 23 },
  exercises: { flexDirection: "row", flexWrap: "wrap" },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm, paddingRight: space.md },
}));
