import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "../../components/Text";
import { PinBoard, PinCard, type Pin } from "../../components/PinBoard";
import { LanguageList } from "../../components/LanguageList";
import { ExercisePin, WeekBar } from "../../components/PinPictures";
import { recapWhenText } from "../../components/RecapParts";
import { ReminderCard } from "../../components/ReminderCard";
import { SectionMenu, useSections } from "../../components/SectionMenu";
import { Button, Chip, Icon, Screen, Toggle } from "../../components/ui";
import { wordsIn } from "../../lib/greetings";
import { formatRest } from "../../lib/format";
import { deleteMyAccount, logOut } from "../../lib/account";
import { useDemo } from "../../lib/demoMode";
import { AREA_LABEL, BODY_AREAS } from "../../lib/injuries";
import { useLayout } from "../../lib/layout";
import { MOVES } from "../../lib/moves";
import { canRemind } from "../../lib/notifications";
import { confirm, notify } from "../../lib/platform";
import { hush, say, unlockSpeaker } from "../../lib/speak";
import { daysThisWeek, finished, weekStreak } from "../../lib/stats";
import { checkLogin, sync, getSyncStatus, onSyncStatus, type SyncStatus } from "../../lib/sync";
import { lookName } from "../../lib/themes";
import { voiceAvailable } from "../../lib/voiceApi";
import { useStore, type Store } from "../../store";
import type { Workout } from "../../lib/types";
import { colors, font, isDark, plate, radius, space, themedStyles, type ThemeChoice } from "../../theme";

const REST_CHOICES = [30, 60, 90, 120, 180, 240];

/** One topic at a time: which cards belong together, in reading order. A section without cards isn't shown. */
const SECTIONS = [
  { id: "you", title: "You", cards: ["profile", "goal", "recap", "greeter"] },
  { id: "training", title: "Training", cards: ["rest", "units", "injuries", "picture", "reminders"] },
  { id: "voice", title: "Voice", cards: ["voice", "check"] },
  { id: "display", title: "Display", cards: ["theme", "language"] },
  { id: "account", title: "Account", cards: ["account", "data"] },
];

const THEMES: { id: ThemeChoice; label: string; icon: "contrast" | "sunny" | "moon" }[] = [
  { id: "auto", label: "Auto", icon: "contrast" },
  { id: "light", label: "Light", icon: "sunny" },
  { id: "dark", label: "Dark", icon: "moon" },
];

/** The exercise in the picture: the one done in the most workouts, or one to start with. */
function pictured(workouts: Workout[]): { id: string; caption: string } {
  const counts = new Map<string, number>();
  for (const w of workouts) for (const id of new Set(w.exercises.map((e) => e.exerciseId))) if (MOVES[id]) counts.set(id, (counts.get(id) ?? 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  return top ? { id: top[0], caption: `In ${top[1]} of your workouts` } : { id: "deadlift", caption: "See how it's done" };
}

/** Changes the voice settings, then lets the person hear the result. */
function setVoice(change: Partial<Pick<Store, "speakReplies" | "voice">>) {
  useStore.setState(change);
  if (!useStore.getState().speakReplies) return hush();
  unlockSpeaker();
  void say("Hi, I'm Inko. Bench, 60 kilos, 8 reps.", "en");
}

function syncText(status: SyncStatus, waiting: number): string {
  switch (status.state) {
    case "off":
      return "Saved on this phone only. Supabase keys aren't set yet.";
    case "syncing":
      return "Saving a copy to Supabase…";
    case "synced":
      return waiting ? `${waiting} change${waiting > 1 ? "s" : ""} waiting to be saved.` : "Everything is saved to Supabase.";
    case "waiting":
      return `Some changes aren't saved to Supabase yet. Will try again. ${status.error}`;
    case "signed_out":
      return "Sign in again to keep saving your workouts. Everything is still on this phone.";
  }
}

export default function Me() {
  const layout = useLayout();
  const app = layout === "app";
  const roomy = layout === "wide" || layout === "medium";
  const workouts = useStore((st) => st.workouts);
  const profile = useStore((s) => s.profile);
  const injuries = useStore((s) => s.injuries);
  const theme = useStore((s) => s.theme);
  const look = useStore((s) => s.looks[isDark() ? "dark" : "light"]);
  const language = useStore((s) => s.language);
  const [choosing, setChoosing] = useState(false);
  const speakReplies = useStore((s) => s.speakReplies);
  const voice = useStore((s) => s.voice);
  const greeter = useStore((s) => s.greeter);
  const recap = useStore((s) => s.recap);
  const doubleCheck = useStore((s) => s.doubleCheck);
  const waiting = useStore((s) => s.syncQueue.length);
  /** Account and data are about the real person, so the demo doesn't show them. */
  const demo = useDemo((st) => st.on);
  const updateProfile = useStore((s) => s.updateProfile);
  const [name, setName] = useState(profile.name);
  // Signing in or logging out changes whose name this is while the screen stays open.
  useEffect(() => setName(profile.name), [profile.name]);
  const [status, setStatus] = useState(getSyncStatus());
  useEffect(() => onSyncStatus(setStatus), []);
  useFocusEffect(useCallback(() => void checkLogin(), []));
  const router = useRouter();
  const posts = useStore((st) => st.posts.length);
  const plan = useStore((st) => st.plan ?? st.planDraft);
  const accountEmail = useStore((s) => s.accountEmail);
  /** What the app is busy with, so nobody starts logging out twice. */
  const [busy, setBusy] = useState<"logout" | "delete" | null>(null);

  const doLogOut = async (evenIfUnsaved = false) => {
    setBusy("logout");
    const result = await logOut(evenIfUnsaved).catch(() => "failed" as const);
    setBusy(null);
    if (result === "failed") notify("Couldn't log out", "Something went wrong on this phone. Try again.");
    if (result === "unsaved") {
      confirm(
        "Some changes aren't saved",
        "They couldn't be uploaded, so logging out now deletes them for good. Check your internet and try again.",
        "Log out anyway",
        () => void doLogOut(true),
        { cancelLabel: "Stay signed in" },
      );
    }
  };

  const askLogOut = () => {
    if (useStore.getState().active) {
      return notify("Finish your workout first", "You have a workout in progress. Finish or discard it, then log out.");
    }
    confirm("Log out?", "Your workouts stay in your account and are removed from this phone. Sign in to get them back." + (posts > 0 || plan ? " Your posts, their photos and your uploaded plan are only on this device, so they will be deleted." : ""), "Log out", () => void doLogOut(), {
      tone: "primary",
    });
  };

  const doDelete = async () => {
    setBusy("delete");
    const result = await deleteMyAccount();
    setBusy(null);
    if (result.ok) setName("");
    else notify("Couldn't delete everything", result.message);
  };

  const done = finished(workouts);
  const count = done.length;
  const days = daysThisWeek(workouts);
  const picture = pictured(done);
  const streak = weekStreak(workouts, profile.weeklyGoal);
  const restAt = REST_CHOICES.indexOf(profile.defaultRestSeconds);
  /** The nearest choice up or down, also when the saved time isn't one of them. */
  const restStep = (by: 1 | -1) =>
    by > 0 ? REST_CHOICES.find((r) => r > profile.defaultRestSeconds) : [...REST_CHOICES].reverse().find((r) => r < profile.defaultRestSeconds);
  const moveRest = (by: 1 | -1) => {
    const next = restStep(by);
    if (next) updateProfile({ defaultRestSeconds: next });
  };

  const all: (Pin | false)[] = [
    {
      id: "profile",
      wideOnPhone: true,
      picture: {
        height: 170,
        draw: (w, h) => <WeekBar done={days} goal={profile.weeklyGoal} width={w} height={h} />,
      },
      view: (
        <View style={s.heroBody}>
          <View style={s.face}>
            <Text style={s.faceText}>{profile.name.charAt(0).toUpperCase() || "?"}</Text>
          </View>
          <TextInput
            value={name}
            onChangeText={setName}
            onBlur={() => (name.trim() ? name.trim() !== profile.name && updateProfile({ name: name.trim() }) : setName(profile.name))}
            onSubmitEditing={() => name.trim() && updateProfile({ name: name.trim() })}
            accessibilityLabel="Name"
            placeholder="What should Inko call you?"
            placeholderTextColor={colors.textFaint}
            maxLength={40}
            style={s.input}
          />
          <Text style={font.small}>
            {count === 0
              ? "Finish a workout to load the bar."
              : [
                  `${days} of ${profile.weeklyGoal} days this week`,
                  streak > 0 ? `${streak} week${streak === 1 ? "" : "s"} in a row` : `${count} workout${count === 1 ? "" : "s"} so far`,
                ].join(" · ")}
          </Text>
        </View>
      ),
    },
    {
      id: "goal",
      tone: "soft",
      view: (
        <PinCard icon="trophy-outline" title="Weekly goal">
          <Stepper
            inRow={roomy}
            value={String(profile.weeklyGoal)}
            unit="days a week"
            less={{ label: "Fewer days", onPress: () => updateProfile({ weeklyGoal: Math.max(1, profile.weeklyGoal - 1) }) }}
            more={{ label: "More days", onPress: () => updateProfile({ weeklyGoal: Math.min(7, profile.weeklyGoal + 1) }) }}
          />
        </PinCard>
      ),
    },
    {
      id: "theme",
      view: (
        <PinCard icon="color-palette-outline" title="Appearance">
          <View style={s.themes}>
            {THEMES.map((t) => {
              const on = theme === t.id;
              return (
                <Pressable key={t.id} accessibilityRole="radio" accessibilityLabel={t.label} aria-checked={on} onPress={() => useStore.setState({ theme: t.id })} style={s.theme}>
                  <View style={[s.themeIcon, on && { backgroundColor: colors.accent }]}>
                    <Icon name={t.icon} size={20} color={on ? colors.onAccent : colors.text} />
                  </View>
                  <Text style={[font.small, on && { color: colors.text, fontWeight: "700" }]}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Button label={lookName(look, isDark() ? "dark" : "light")} icon="color-palette-outline" small style={{ minHeight: 44 }} onPress={() => router.push("/appearance")} />
        </PinCard>
      ),
    },
    canRemind && !demo && { id: "reminders", wideOnPhone: true, view: <ReminderCard /> },
    {
      id: "greeter",
      view: (
        <PinCard icon="paw-outline" title="Inko's cat">
          <Toggle label="Say hello" hint="Once a day, when you open Inko" on={greeter.on} onChange={(on) => useStore.setState({ greeter: { ...greeter, on, chosen: true } })} />
        </PinCard>
      ),
    },
    {
      id: "recap",
      wideOnPhone: true,
      view: (
        <PinCard icon="film-outline" title="Your story">
          <Text style={font.small}>{recapWhenText(recap)}</Text>
          <View style={s.chips}>
            <Button label="Watch my week" icon="play-circle-outline" small style={{ minHeight: 44 }} onPress={() => router.push("/recap?of=week")} />
            <Button label="Choose when" variant="ghost" small style={{ minHeight: 44 }} onPress={() => router.push("/recap?of=week")} />
          </View>
        </PinCard>
      ),
    },
    { id: "picture", wideOnPhone: true, tone: "picture", picture: { height: 240, draw: (_, h) => <ExercisePin exerciseId={picture.id} caption={picture.caption} height={h} /> } },
    voiceAvailable && {
      id: "voice",
      view: (
        <PinCard icon="volume-medium-outline" title="Inko's voice">
          <Toggle label="Speak replies" on={speakReplies} onChange={(on) => setVoice({ speakReplies: on })} />
          {speakReplies ? (
            <View style={s.chips}>
              <Chip raised label="Male" active={voice === "male"} onPress={() => setVoice({ voice: "male" })} />
              <Chip raised label="Female" active={voice === "female"} onPress={() => setVoice({ voice: "female" })} />
            </View>
          ) : (
            <Text style={font.small}>Inko shows its replies but doesn't say them.</Text>
          )}
        </PinCard>
      ),
    },
    {
      id: "rest",
      view: (
        <PinCard icon="timer-outline" title="Rest between sets">
          <Stepper
            inRow={roomy}
            value={formatRest(profile.defaultRestSeconds)}
            unit="for new exercises"
            less={{ label: "Less rest", onPress: () => moveRest(-1), disabled: restAt === 0 }}
            more={{ label: "More rest", onPress: () => moveRest(1), disabled: restAt === REST_CHOICES.length - 1 }}
          />
        </PinCard>
      ),
    },
    {
      id: "language",
      view: (
        <PinCard icon="language" title="Language">
          <Button label={language ? wordsIn(language).name : "Automatic"} small style={{ minHeight: 44 }} onPress={() => setChoosing(true)} />
          <Text style={font.small}>
            {!language
              ? "Inko answers in the language you speak."
              : "For Inko's replies. Buttons and exercises stay in English."}
          </Text>
        </PinCard>
      ),
    },
    {
      id: "units",
      view: (
        <PinCard icon="barbell-outline" title="Units">
          <View style={s.chips}>
            <Chip raised label="kg" active={profile.unit === "kg"} onPress={() => updateProfile({ unit: "kg" })} />
            <Chip raised label="lb" active={profile.unit === "lb"} onPress={() => updateProfile({ unit: "lb" })} />
          </View>
        </PinCard>
      ),
    },
    voiceAvailable && {
      id: "check",
      view: (
        <PinCard icon="shield-checkmark-outline" title="Double-check">
          <Toggle label="Check my sets" on={doubleCheck} onChange={(on) => useStore.setState({ doubleCheck: on })} />
          <Text style={font.small}>{doubleCheck ? "If Inko isn't sure it understood you, it asks you to say it again." : "Inko asks less often, so check the numbers after you speak."}</Text>
        </PinCard>
      ),
    },
    {
      id: "injuries",
      wideOnPhone: true,
      view: (
        <PinCard icon="bandage-outline" title="Injuries">
          <View style={s.chips}>
            {BODY_AREAS.map((a) => (
              <Chip key={a} raised label={AREA_LABEL[a]} active={injuries.includes(a)} onPress={() => useStore.getState().toggleInjury(a)} />
            ))}
          </View>
          <Text style={font.small}>Inko warns you before you add an exercise that loads these. General guidance, not medical advice. The list stays on this {app ? "phone" : "device"}.</Text>
        </PinCard>
      ),
    },
    status.state !== "off" && !demo && {
      id: "account",
      wideOnPhone: true,
      view: (
        <PinCard icon="person-circle-outline" title="Account">
          {accountEmail ? (
            <>
              <Text style={font.body}>{accountEmail}</Text>
              {status.state === "signed_out" ? <Button label="Sign in again" variant="primary" onPress={() => router.push("/account?mode=again")} /> : null}
              <Button
                label={busy === "logout" ? "Saving, then logging out…" : "Log out"}
                icon="log-out-outline"
                onPress={askLogOut}
                disabled={busy !== null}
              />
            </>
          ) : (
            <>
              <Text style={font.body}>You're using Inko as a guest.</Text>
              <Text style={font.small}>If you remove the app or clear the browser, you can't get your workouts back. Create an account to keep them.</Text>
              <Button label="Create account" variant="primary" onPress={() => router.push("/account?mode=create")} />
              <Button label="Sign in" onPress={() => router.push("/account?mode=signin")} />
            </>
          )}
        </PinCard>
      ),
    },
    !demo && {
      id: "data",
      wideOnPhone: true,
      view: (
        <PinCard icon="cloud-outline" title="Your data">
          <Text style={font.body}>{syncText(status, waiting)}</Text>
          {status.state !== "off" ? <Button small label="Sync now" icon="sync-outline" onPress={() => void sync()} /> : null}
          <Button
            label={busy === "delete" ? "Deleting…" : accountEmail ? "Delete my account" : "Delete my data"}
            icon="trash-outline"
            variant="outline"
            disabled={busy !== null}
            onPress={() =>
              confirm(
                `${profile.name ? `${profile.name}, are` : "Are"} you sure you want to delete your ${accountEmail ? "account" : "data"}?`,
                status.state === "off"
                  ? "All workouts, routines and settings on this phone will be deleted. This can't be undone."
                  : `All your workouts, routines and settings will be deleted from this phone and from Supabase, and you leave your spaces.${accountEmail ? ` Your account (${accountEmail}) is deleted too.` : ""} This can't be undone.`,
                "Yes, delete",
                () => void doDelete(),
                { cancelLabel: accountEmail ? "Keep my account" : "Keep my data" },
              )
            }
          />
        </PinCard>
      ),
    },
  ];

  const pins = all.filter((p) => p !== false);
  /** On a phone the story takes a whole row, so the two small cards go first and fill theirs. */
  const inOrder = (cards: string[]) => (roomy || !cards.includes("recap") ? cards : ["profile", "goal", "greeter", "recap"]);
  const sections = SECTIONS.map(({ cards, ...section }) => ({ ...section, pins: inOrder(cards).flatMap((id) => pins.find((p) => p.id === id) ?? []) })).filter((x) => x.pins.length);
  const { scroller, at, place, onScrollTo, go } = useSections(sections.map((x) => x.id));

  return (
    <View style={{ flex: 1 }}>
      <Screen title="Me" scrollRef={scroller} onScrollTo={onScrollTo} pinned={<SectionMenu items={sections} at={at} onGo={go} />}>
        {sections.map((x) => (
          <View key={x.id} onLayout={(e) => place(x.id, e.nativeEvent.layout.y)} style={s.section}>
            <Text style={font.section} accessibilityRole="header">
              {x.title}
            </Text>
            <PinBoard scrolls most={2} pins={x.pins} />
          </View>
        ))}
        <Text style={[font.tiny, { textAlign: "center", marginTop: space.xxl }]}>Inko prototype</Text>
      </Screen>
      {choosing ? <LanguageList automatic onClose={() => setChoosing(false)} /> : null}
    </View>
  );
}

interface Step {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

/** @param inRow the buttons beside the number, to save height */
function Stepper({ value, unit, less, more, inRow }: { inRow: boolean; value: string; unit: string; less: Step; more: Step }) {
  const button = (step: Step, name: "remove" | "add") => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={step.label}
      accessibilityState={{ disabled: !!step.disabled }}
      disabled={step.disabled}
      onPress={step.onPress}
      style={({ pressed }) => [s.step, inRow && s.stepSmall, step.disabled && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
    >
      <Icon name={name} size={20} color={colors.accent} />
    </Pressable>
  );
  return (
    <View style={[{ gap: space.sm }, inRow && { flexDirection: "row", alignItems: "center" }]}>
      <View style={inRow && { flex: 1 }}>
        <Text style={[s.big, inRow && { fontSize: 44, lineHeight: 46 }]}>{value}</Text>
        <Text style={font.small}>{unit}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {button(less, "remove")}
        {button(more, "add")}
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  section: { paddingTop: space.xxl, paddingBottom: space.lg, gap: space.lg },
  input: {
    backgroundColor: colors.cardRaised,
    color: colors.text,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    fontSize: 16,
  },
  heroBody: { padding: space.lg, paddingTop: 0, gap: space.md },
  face: { width: 72, height: 72, marginTop: -36, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent, borderWidth: 4, borderColor: colors.card },
  faceText: { color: colors.onAccent, fontSize: 28, lineHeight: 38, fontWeight: "800" },
  themes: { flexDirection: "row", justifyContent: "space-between", maxWidth: 220 },
  theme: { flex: 1, alignItems: "center", gap: 4 },
  themeIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.cardRaised },
  step: { flex: 1, maxWidth: 88, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  stepSmall: { flex: undefined, flexGrow: 0, flexShrink: 0, flexBasis: "auto", width: 44 },
  big: { ...plate, fontSize: 52, lineHeight: 54, fontVariant: ["tabular-nums"], fontWeight: "800", color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
}));
