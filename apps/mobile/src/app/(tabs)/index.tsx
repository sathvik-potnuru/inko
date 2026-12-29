import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CommunityFeed } from "../../components/CommunityFeed";
import { Text } from "../../components/Text";
import { Button, Card, Icon, Screen, SectionTitle } from "../../components/ui";
import { useLayout } from "../../lib/layout";
import { useStartWorkout } from "../../lib/useStartWorkout";
import { ActiveWorkoutBar } from "../../components/ActiveWorkoutBar";
import { HomePage } from "../../components/web/HomePage";
import { InkoIntro } from "../../components/InkoIntro";
import { NextUp } from "../../components/NextUp";
import { RoutinePoster } from "../../components/RoutinePoster";
import { ThisWeek } from "../../components/ThisWeek";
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
  const workouts = useStore((st) => st.workouts);
  const routines = useStore((st) => st.routines);

  return (
    <>
      <RecapDue />
      <View style={{ marginTop: space.lg, marginBottom: space.xxl }}>
        <NextUp />
      </View>
      <ThisWeek />

      <SectionTitle right={<Button small variant="ghost" label="See all" onPress={() => router.push("/train")} />}>
        Routines
      </SectionTitle>
      {routines.length === 0 ? (
        <Card onPress={() => router.push("/routine/new")} style={s.newRoutine}>
          <Icon name="add-circle-outline" size={22} color={colors.accent} />
          <Text style={font.body}>Make your first routine, like "Push day"</Text>
        </Card>
      ) : (
        <View style={{ gap: space.md }}>
          {routines.slice(0, 4).map((r) => (
            <RoutinePoster key={r.id} routine={r} openLabel={`Start ${r.name}`} onOpen={() => start(r.id)} />
          ))}
        </View>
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
  newRoutine: { flexDirection: "row", alignItems: "center", gap: space.md },
}));
