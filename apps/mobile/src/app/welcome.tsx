/**
 * First screen on a new install, and after logging out: create an account, sign
 * in or continue as a guest. Then it asks for a name and opens Home. Someone who
 * signs in to an account that has a name goes straight to Home.
 */
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text, TextInput } from "../components/Text";
import { Button } from "../components/ui";
import { supabase } from "../lib/supabase";
import { useStore } from "../store";
import { colors, radius, space, themedStyles } from "../theme";

const GOALS = [2, 3, 4, 5, 6];

/** Inko says hello in each language in turn, English first. */
const GREETINGS = [
  { hello: "Hi there!", lead: "I'm Inko, your gym buddy. I'll remember every set. You just lift." },
  { hello: "నమస్తే!", lead: "నేను Inko, నీ జిమ్ బడ్డీని. ప్రతి set నేను గుర్తుంచుకుంటాను, నువ్వు లిఫ్ట్ చెయ్యి చాలు." },
  { hello: "नमस्ते!", lead: "मैं Inko हूँ, तुम्हारा जिम बडी। हर set मैं याद रखूँगा, तुम बस लिफ़्ट करो।" },
];
const GREETING_MS = 5000;

function Greeting() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % GREETINGS.length), GREETING_MS);
    return () => clearInterval(timer);
  }, []);
  const { hello, lead } = GREETINGS[index]!;
  return (
    <View style={s.greeting}>
      <Text style={s.hello}>{hello}</Text>
      <Text style={s.lead}>{lead}</Text>
    </View>
  );
}

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useStore((s) => s.profile);
  const [name, setName] = useState(profile.name);
  const [goal, setGoal] = useState(profile.weeklyGoal);
  const ready = name.trim().length > 0;
  const accountEmail = useStore((s) => s.accountEmail);
  const [asGuest, setAsGuest] = useState(false);
  // Without Supabase there are no accounts, so there is nothing to choose.
  const choosing = supabase !== null && !accountEmail && !asGuest;

  const go = () => {
    if (!ready) return;
    useStore.getState().updateProfile({ name: name.trim(), weeklyGoal: goal });
    router.replace("/");
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[s.page, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}
    >
      <View style={s.brand}>
        <View style={s.logo}>
          <Text style={s.logoText}>i</Text>
        </View>
        <Text style={s.wordmark}>inko</Text>
      </View>

      <Greeting />

      {choosing ? (
        <>
          <View style={{ flex: 1 }} />
          <View style={{ gap: space.md }}>
            <Button label="Create account" variant="primary" onPress={() => router.push("/account?mode=create")} />
            <Button label="Sign in" onPress={() => router.push("/account?mode=signin")} />
            <Button label="Continue as guest" variant="ghost" onPress={() => setAsGuest(true)} />
            <Text style={[s.hint, { textAlign: "center" }]}>Guests can create an account later and keep their workouts.</Text>
          </View>
        </>
      ) : (
        <>
          <View style={s.form}>
            <Text style={s.label}>What should I call you?</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              onSubmitEditing={go}
              placeholder="Your name"
              placeholderTextColor={colors.textFaint}
              maxLength={40}
              autoFocus
              returnKeyType="done"
              style={s.input}
            />

            <Text style={[s.label, { marginTop: space.lg }]}>How many days a week do you want to train?</Text>
            <View style={s.goals}>
              {GOALS.map((g) => (
                <Pressable
                  key={g}
                  onPress={() => setGoal(g)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: g === goal }}
                  style={[s.goal, g === goal && s.goalOn]}
                >
                  <Text style={[s.goalText, g === goal && { color: colors.onAccent }]}>{g}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={s.hint}>You can change this any time in Me.</Text>
          </View>

          <View style={{ flex: 1 }} />
          <Button label="Let's go" icon="arrow-forward" variant="primary" onPress={go} disabled={!ready} />
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.xl, gap: space.xl },
  brand: { flexDirection: "row", alignItems: "center", gap: space.sm },
  logo: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  logoText: { color: colors.onAccent, fontSize: 20, fontWeight: "800" },
  wordmark: { color: colors.text, fontSize: 22, fontWeight: "800" },
  /** Tall enough for the longest greeting, so the form below never moves. */
  greeting: { minHeight: 136, gap: space.xs },
  hello: { color: colors.text, fontSize: 34, lineHeight: 52, fontWeight: "800" },
  lead: { color: colors.textMuted, fontSize: 16, lineHeight: 26 },
  form: { gap: space.sm, marginTop: space.md },
  label: { color: colors.text, fontSize: 15, fontWeight: "600" },
  input: {
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 15,
    fontSize: 17,
    borderWidth: 1,
    borderColor: colors.border,
  },
  goals: { flexDirection: "row", gap: space.sm },
  goal: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  goalOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  goalText: { color: colors.text, fontSize: 17, fontWeight: "700" },
  hint: { color: colors.textFaint, fontSize: 13 },
}));
