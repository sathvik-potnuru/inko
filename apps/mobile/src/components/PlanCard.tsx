/** On Train: today's part of the plan, or the way to get one. */
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { exerciseById } from "../lib/exercises";
import { dayTitle, todaysDay } from "../lib/plan";
import { useLayout } from "../lib/layout";
import { useStartPlanDay } from "../lib/useStartWorkout";
import { useStore } from "../store";
import { colors, font, plate, radius, space, themedStyles } from "../theme";
import { UploadArt } from "./PlanPictures";
import { Text } from "./Text";
import { Button, Icon, SectionTitle } from "./ui";
import { Section } from "./web/Grid";

export function PlanCard() {
  const router = useRouter();
  const start = useStartPlanDay();
  const app = useLayout() === "app";
  const plan = useStore((s) => s.plan);
  const draft = useStore((s) => s.planDraft);
  const workouts = useStore((s) => s.workouts);
  const activeId = useStore((s) => s.active?.id);
  const open = () => router.push("/plan");

  if (!plan && !draft) return <Offer onPress={open} app={app} />;
  if (!plan || draft) {
    return (
      <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => [s.offer, !app && s.offerCard, pressed && { opacity: 0.7 }]}>
        <Icon name="document-text-outline" size={22} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <Text style={[font.body, { fontWeight: "700" }]}>Check your plan</Text>
          <Text style={font.small}>{`"${draft!.title}" is waiting for you to look through`}</Text>
        </View>
        <Icon name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
    );
  }

  const today = todaysDay(plan, workouts);
  const going = !!today && !!activeId && today.day.workoutId === activeId;
  const sets = today?.day.exercises.reduce((n, e) => n + e.sets.length, 0) ?? 0;
  const seeAll = <Button label="See plan" variant="ghost" small onPress={open} />;
  const heading = today?.when === "next" ? "Next in your plan" : "Today's goals";
  const body = today ? (
    <View style={{ gap: space.sm }}>
      <Text style={s.name}>{dayTitle(today.day, plan)}</Text>
      <Text style={font.small} numberOfLines={2}>
        {sets} sets · {today.day.exercises.map((e) => exerciseById(e.exerciseId!).name).join(", ")}
      </Text>
      {today.when === "done" ? (
        <View style={s.done}>
          <Icon name="checkmark-circle" size={18} color={colors.success} />
          <Text style={font.small}>Done for today</Text>
        </View>
      ) : going ? (
        <Text style={font.small}>You're doing it now</Text>
      ) : (
        <Button
          label={today.when === "next" ? "Start it today" : "Start with these goals"}
          icon="play"
          variant={today.when === "next" ? "secondary" : "primary"}
          onPress={() => start(today.day.id)}
          style={{ marginTop: space.sm }}
        />
      )}
    </View>
  ) : (
    <Text style={font.small}>Every day of this plan is done. Upload the next one from "See plan".</Text>
  );

  return app ? (
    <View>
      <SectionTitle right={seeAll}>{heading}</SectionTitle>
      {body}
    </View>
  ) : (
    <Section title={heading} right={seeAll} fill={false}>
      {body}
    </Section>
  );
}

/** The way in to the plans board, for someone without a plan. */
function Offer({ onPress, app }: { onPress: () => void; app: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onHoverIn={() => setOver(true)}
      onHoverOut={() => setOver(false)}
      style={({ pressed }) => [s.board, app && { marginTop: space.md }, pressed && { opacity: 0.8 }]}
    >
      <UploadArt size={72} over={over} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.name}>Train with a plan</Text>
        <Text style={font.small}>Upload yours, or pick a ready-made week</Text>
      </View>
      <Icon name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const s = themedStyles(() => ({
  offer: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, paddingHorizontal: space.xs, marginTop: space.md },
  offerCard: { marginTop: 0, paddingVertical: space.lg, paddingHorizontal: 20, borderRadius: radius.lg, backgroundColor: colors.card },
  board: { flexDirection: "row", alignItems: "center", gap: space.lg, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.card },
  name: { color: colors.text, ...plate, fontSize: 32, lineHeight: 34 },
  done: { flexDirection: "row", alignItems: "center", gap: space.sm },
}));
