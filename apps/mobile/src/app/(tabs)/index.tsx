import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ring } from "../../components/charts";
import { CommunityFeed } from "../../components/CommunityFeed";
import { Text } from "../../components/Text";
import { Button, Card, Empty, Icon, Screen, SectionTitle } from "../../components/ui";
import { WorkoutCard } from "../../components/WorkoutCard";
import { exerciseById } from "../../lib/exercises";
import { dayKey, daysThisWeek, trainedDays, weekStart, weekStreak } from "../../lib/stats";
import { useSpeakSet, useStartWorkout } from "../../lib/useStartWorkout";
import { voiceAvailable } from "../../lib/voiceApi";
import { useStore } from "../../store";
import { colors, font, radius, space, themedStyles } from "../../theme";

type View_ = "home" | "community";
const VIEWS: { id: View_; label: string; icon: "home-outline" | "people-outline"; hint: string }[] = [
  { id: "home", label: "Home", icon: "home-outline", hint: "Your training" },
  { id: "community", label: "Community", icon: "people-outline", hint: "People you follow and your groups" },
];

/** What Inko says on Home. Plain rules for now; Sarvam 105B can write these later. */
function inkoSays(trainedToday: boolean, done: number, goal: number, anyWorkouts: boolean): string {
  if (!anyWorkouts) return "पहला workout शुरू करो। मैं सब याद रखूँगा।";
  if (trainedToday) return "आज का workout हो गया। बढ़िया!";
  if (done >= goal) return "इस हफ़्ते का goal पूरा! आज का दिन बोनस है।";
  const shifted = new Date(Date.now() - 4 * 3_600_000);
  const daysLeft = 7 - ((shifted.getDay() + 6) % 7);
  const needed = goal - done;
  if (needed > daysLeft) return "इस हफ़्ते goal मुश्किल है, पर आज एक workout तो बनता है।";
  if (needed === daysLeft) return "अब हर दिन ज़रूरी है। आज चलें?";
  return `इस हफ़्ते ${needed} दिन और। आज शुरू करें?`;
}

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const name = useStore((st) => st.profile.name);
  const [view, setView] = useState<View_>("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const current = VIEWS.find((v) => v.id === view)!;

  const header = (
    <View style={s.header}>
      <Pressable
        onPress={() => setMenuOpen(true)}
        style={s.switcher}
        accessibilityRole="button"
        accessibilityLabel={`${current.label}. Switch view`}
      >
        <Text style={font.title}>{current.label}</Text>
        <Icon name="chevron-down" size={20} color={colors.textMuted} />
      </Pressable>
      <Pressable onPress={() => router.push("/me")} style={s.me} accessibilityLabel="Me">
        <Text style={s.meText}>{name.charAt(0).toUpperCase() || "?"}</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Screen header={header}>{view === "home" ? <HomeFeed /> : <CommunityFeed />}</Screen>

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

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

function HomeFeed() {
  const router = useRouter();
  const start = useStartWorkout();
  const speak = useSpeakSet();
  const profile = useStore((st) => st.profile);
  const workouts = useStore((st) => st.workouts);
  const routines = useStore((st) => st.routines);
  const active = useStore((st) => st.active);

  const done = daysThisWeek(workouts);
  const streak = weekStreak(workouts, profile.weeklyGoal);
  const trained = trainedDays(workouts);
  const today = dayKey(new Date());
  const monday = weekStart(new Date());
  const week = DAY_LETTERS.map((letter, i) => {
    const key = dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 12));
    return { letter, key, done: trained.has(key), today: key === today };
  });

  return (
    <>
      <Text style={s.greeting}>
        {greeting()}, {profile.name}
      </Text>

      <Card style={{ gap: space.lg }}>
        <View style={s.goal}>
          <Ring value={done} max={profile.weeklyGoal} label={`${done}/${profile.weeklyGoal}`} size={72} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={font.heading}>This week</Text>
            <Text style={font.small}>
              {done} of {profile.weeklyGoal} workout days
            </Text>
            <View style={s.streak}>
              <Icon name="flame" size={15} color={streak > 0 ? colors.accent : colors.textFaint} />
              <Text style={[s.streakText, streak > 0 && { color: colors.accent }]}>
                {streak > 0 ? `${streak}-week streak` : "Start a streak this week"}
              </Text>
            </View>
          </View>
        </View>
        <View style={s.week}>
          {week.map((d) => (
            <View key={d.key} style={s.day}>
              <Text style={[s.dayLetter, d.today && { color: colors.text }]}>{d.letter}</Text>
              <View style={[s.dayDot, d.done && s.dayDone, d.today && !d.done && s.dayToday]}>
                {d.done ? <Icon name="checkmark" size={14} color={colors.onAccent} /> : null}
              </View>
            </View>
          ))}
        </View>
      </Card>

      <Button
        label={active ? "Resume workout" : "Start empty workout"}
        icon={active ? "play" : "add"}
        variant="primary"
        onPress={() => (active ? router.push("/workout") : start())}
        style={{ marginTop: space.md }}
      />
      {voiceAvailable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log a set by voice"
          onPress={speak}
          style={({ pressed }) => [s.voice, pressed && { opacity: 0.7 }]}
        >
          <View style={s.voiceIcon}>
            <Icon name="mic" size={22} color={colors.onAccent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={font.heading}>Tap and speak</Text>
            <Text style={font.small}>“Lat pulldown 40 kilo, 10 reps”</Text>
          </View>
        </Pressable>
      ) : null}

      <View style={s.inko}>
        <View style={s.inkoAvatar}>
          <Text style={s.inkoAvatarText}>i</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.inkoName}>Inko</Text>
          <Text style={font.body}>{inkoSays(trained.has(today), done, profile.weeklyGoal, workouts.length > 0)}</Text>
        </View>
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
        <View style={s.routineGrid}>
          {routines.slice(0, 4).map((r) => (
            <Pressable key={r.id} onPress={() => start(r.id)} style={({ pressed }) => [s.routineTile, pressed && { opacity: 0.7 }]}>
              <Text style={font.heading} numberOfLines={1}>
                {r.name}
              </Text>
              <Text style={s.tileSub} numberOfLines={2}>
                {r.exercises.map((e) => exerciseById(e.exerciseId).name).join(", ") || "No exercises yet"}
              </Text>
              <View style={s.tileFoot}>
                <Text style={s.tileMeta}>{r.exercises.length} exercises</Text>
                <View style={s.play}>
                  <Icon name="play" size={13} color={colors.onAccent} />
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      <SectionTitle
        right={workouts.length > 0 ? <Button small variant="ghost" label="History" onPress={() => router.push("/progress")} /> : undefined}
      >
        Recent workouts
      </SectionTitle>
      {workouts.length === 0 ? (
        <Empty icon="barbell-outline" title="No workouts yet" body="Finished workouts show up here with their PRs." />
      ) : (
        workouts.slice(0, 3).map((w) => <WorkoutCard key={w.id} workout={w} />)
      )}
    </>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const s = themedStyles(() => ({
  voice: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    marginTop: space.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  voiceIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent },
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
  greeting: { color: colors.textMuted, fontSize: 15, marginBottom: space.lg },
  goal: { flexDirection: "row", alignItems: "center", gap: space.lg },
  streak: { flexDirection: "row", alignItems: "center", gap: 4 },
  streakText: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", gap: 6 },
  dayLetter: { color: colors.textFaint, fontSize: 12, fontWeight: "700" },
  dayDot: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.cardRaised, alignItems: "center", justifyContent: "center" },
  dayDone: { backgroundColor: colors.accent },
  dayToday: { borderWidth: 1.5, borderColor: colors.accent },
  inko: {
    flexDirection: "row",
    gap: space.md,
    alignItems: "center",
    marginTop: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
  },
  inkoAvatar: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  inkoAvatarText: { color: colors.onAccent, fontSize: 18, fontWeight: "800" },
  inkoName: { color: colors.accent, fontSize: 12, fontWeight: "700", marginBottom: 2 },
  newRoutine: { flexDirection: "row", alignItems: "center", gap: space.md },
  routineGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  routineTile: {
    width: "47%",
    flexGrow: 1,
    minHeight: 124,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: 4,
  },
  tileSub: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  tileFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: "auto", paddingTop: space.sm },
  tileMeta: { color: colors.textFaint, fontSize: 12, fontWeight: "600" },
  play: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
}));
