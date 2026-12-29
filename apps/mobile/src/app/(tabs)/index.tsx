import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CommunityFeed } from "../../components/CommunityFeed";
import { Text } from "../../components/Text";
import { Button, Card, Icon, Screen, SectionTitle } from "../../components/ui";
import { exerciseById } from "../../lib/exercises";
import { daysThisWeek, weekDays, weekStreak } from "../../lib/stats";
import { useLayout } from "../../lib/layout";
import { useSpeakSet, useStartWorkout } from "../../lib/useStartWorkout";
import { voiceAvailable } from "../../lib/voiceApi";
import { ActiveWorkoutBar } from "../../components/ActiveWorkoutBar";
import { HomePage } from "../../components/web/HomePage";
import { InkoIntro } from "../../components/InkoIntro";
import { RecapDue } from "../../components/RecapParts";
import { PreviousWorkouts } from "../../components/PreviousWorkouts";
import { useStore } from "../../store";
import { colors, font, radius, space, themedStyles } from "../../theme";

type View_ = "home" | "community";
const VIEWS: { id: View_; label: string; icon: "home-outline" | "people-outline"; hint: string }[] = [
  { id: "home", label: "Home", icon: "home-outline", hint: "Your training" },
  { id: "community", label: "Community", icon: "people-outline", hint: "Workouts from friends and family" },
];

/** The website has its own Home, with room for the week's numbers. */
export default function Home() {
  return useLayout() === "app" ? <AppHome /> : <HomePage />;
}

function AppHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const name = useStore((st) => st.profile.name);
  const [view, setView] = useState<View_>("home");
  // "See it in Community" on a workout's page opens this view.
  // `at` is new each time, so it also works the second time.
  const { show, at } = useLocalSearchParams<{ show?: string; at?: string }>();
  useEffect(() => {
    if (show === "community") setView("community");
  }, [show, at]);
  const [menuOpen, setMenuOpen] = useState(false);

  const me = (
    <Pressable onPress={() => router.push("/me")} hitSlop={6} style={s.me} accessibilityRole="button" accessibilityLabel="Me">
      <Text style={s.meText}>{name.charAt(0).toUpperCase() || "?"}</Text>
    </Pressable>
  );
  const header = (
    <View style={s.header}>
      <Pressable onPress={() => setMenuOpen(true)} style={s.switcher} accessibilityRole="button" accessibilityLabel="Community. Switch view">
        <Text style={font.title}>Community</Text>
        <Icon name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>
      {me}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      {view === "home" ? (
        // Inko's opening includes the title row, because the name moves into it.
        <Screen>
          <InkoIntro onPressName={() => setMenuOpen(true)} right={me} />
          <HomeFeed />
        </Screen>
      ) : (
        <Screen header={header}>
          <CommunityFeed />
        </Screen>
      )}
      {view === "community" ? <ActiveWorkoutBar bottom={8} /> : null}

      {menuOpen ? (
        <View style={StyleSheet.absoluteFill}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} accessibilityLabel="Close menu" />
          <View style={[s.menu, { top: insets.top + 60 }]}>
            {VIEWS.map((v) => (
              <Pressable
                key={v.id}
                onPress={() => {
                  setView(v.id);
                  setMenuOpen(false);
                }}
                style={({ pressed }) => [s.menuItem, pressed && { backgroundColor: colors.cardRaised }]}
              >
                <View style={s.menuIcon}>
                  <Icon name={v.icon} size={18} color={v.id === view ? colors.accent : colors.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.menuLabel, v.id === view && { color: colors.accent }]}>{v.label}</Text>
                  <Text style={s.menuHint}>{v.hint}</Text>
                </View>
                {v.id === view ? <Icon name="checkmark" size={18} color={colors.accent} /> : null}
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function HomeFeed() {
  const router = useRouter();
  const start = useStartWorkout();
  const speak = useSpeakSet();
  const profile = useStore((st) => st.profile);
  const workouts = useStore((st) => st.workouts);
  const routines = useStore((st) => st.routines);
  const active = useStore((st) => st.active);

  const done = daysThisWeek(workouts);
  const week = weekDays(workouts);

  return (
    <>
      <RecapDue />
      <View style={s.start}>
        <Pressable
          accessibilityRole="button"
          onPress={() => (active ? router.push("/workout") : start())}
          style={({ pressed }) => [s.startMain, pressed && { opacity: 0.8 }]}
        >
          <Text style={s.startText} numberOfLines={1}>
            {active ? `Resume ${active.name}` : "Start workout"}
          </Text>
        </Pressable>
        {voiceAvailable ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Log a set by voice" onPress={() => speak("once")} style={({ pressed }) => [s.startMic, pressed && { opacity: 0.8 }]}>
            <Icon name="mic" size={24} color={colors.accent} />
          </Pressable>
        ) : null}
      </View>
      {voiceAvailable ? (
        <Pressable accessibilityRole="button" onPress={() => speak("hands_free")} style={({ pressed }) => [s.handsFree, pressed && { opacity: 0.7 }]}>
          <Icon name="headset" size={22} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={s.handsFreeTitle}>{active ? "Continue hands-free" : "Start hands-free"}</Text>
            <Text style={font.small}>Put on earphones and just talk</Text>
          </View>
          <Icon name="chevron-forward" size={18} color={colors.textFaint} />
        </Pressable>
      ) : null}

      <View style={s.week}>
        <Text style={[font.small, { flex: 1 }]}>
          <Text style={s.weekCount}>{done}</Text> of {profile.weeklyGoal} days{"\n"}
          {weekStreak(workouts, profile.weeklyGoal)}-week streak
        </Text>
        {week.map((d) => (
          <View key={d.key} accessible accessibilityLabel={`${d.name}${d.done ? ", trained" : ""}`} style={[s.day, d.today && s.dayToday, d.done && s.dayDone]}>
            <Text style={[s.dayLetter, d.done && { color: colors.onAccent }]}>{d.letter}</Text>
          </View>
        ))}
      </View>

      <SectionTitle right={<Button small variant="ghost" label="See all" onPress={() => router.push("/train")} />}>
        Quick start
      </SectionTitle>
      {routines.length === 0 ? (
        <Card onPress={() => router.push("/routine/new")} style={s.newRoutine}>
          <Icon name="add-circle-outline" size={22} color={colors.accent} />
          <Text style={font.body}>Make your first routine, like "Push day"</Text>
        </Card>
      ) : (
        routines.slice(0, 4).map((r, i) => (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            accessibilityLabel={`Start ${r.name}`}
            onPress={() => start(r.id)}
            style={({ pressed }) => [s.routine, i > 0 && s.routineLine, pressed && { opacity: 0.6 }]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={font.heading} numberOfLines={1}>
                {r.name}
              </Text>
              <Text style={font.small} numberOfLines={1}>
                {r.exercises.map((e) => exerciseById(e.exerciseId).name).join(", ") || "No exercises yet"}
              </Text>
            </View>
            <Icon name="play" size={20} color={colors.accent} />
          </Pressable>
        ))
      )}

      {workouts.length ? (
        <>
          <SectionTitle right={<Button small variant="ghost" label="See all" onPress={() => router.push("/history")} />}>Previous workouts</SectionTitle>
          <PreviousWorkouts />
        </>
      ) : null}
    </>
  );
}

const s = themedStyles(() => ({
  handsFree: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    marginTop: space.md,
    paddingHorizontal: space.lg + 2,
    paddingVertical: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  handsFreeTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: space.sm },
  switcher: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  me: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.cardRaised, alignItems: "center", justifyContent: "center" },
  meText: { color: colors.text, fontSize: 15, fontWeight: "700" },
  menu: {
    position: "absolute",
    left: space.lg,
    width: 280,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.xs,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  menuItem: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.md },
  menuIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.cardRaised, alignItems: "center", justifyContent: "center" },
  menuLabel: { color: colors.text, fontSize: 15, fontWeight: "700" },
  menuHint: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  start: { flexDirection: "row", gap: space.sm, marginTop: space.lg },
  startMain: { flex: 1, height: 56, alignItems: "center", justifyContent: "center", paddingHorizontal: space.lg, borderRadius: radius.md, backgroundColor: colors.accent },
  startText: { color: colors.onAccent, fontSize: 17, fontWeight: "700" },
  startMic: { width: 56, height: 56, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.card },
  week: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: space.lg },
  weekCount: { color: colors.text, fontSize: 16, fontWeight: "800" },
  day: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "transparent" },
  dayToday: { borderColor: colors.border },
  dayDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  dayLetter: { color: colors.textMuted, fontSize: 12, lineHeight: 16, fontWeight: "700" },
  newRoutine: { flexDirection: "row", alignItems: "center", gap: space.md },
  routine: { minHeight: 68, paddingVertical: space.sm, flexDirection: "row", alignItems: "center", gap: space.lg },
  routineLine: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
}));
