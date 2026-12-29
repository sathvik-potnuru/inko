/**
 * First screen on a new install, and after logging out: continue with Google,
 * create an account, sign in or continue as a guest. Then it asks for a name and opens Home. Someone who
 * signs in to an account that has a name goes straight to Home.
 */
import { useRouter } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { GoogleButton } from "../components/GoogleButton";
import { HandsFreeChoice, SignInFrame, useSignInText } from "../components/SignInFrame";
import { Text, TextInput } from "../components/Text";
import { Button, Icon } from "../components/ui";
import { enterDemo } from "../lib/demo";
import { useJustNamed } from "../lib/greeter";
import { unlockSpeaker } from "../lib/speak";
import { supabase } from "../lib/supabase";
import { useStore } from "../store";
import { colors, radius, space, themedStyles } from "../theme";

const GOALS = [2, 3, 4, 5, 6];

export default function Welcome() {
  const router = useRouter();
  const text = useSignInText();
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
    // The cat says hi on Home. Browsers allow its voice only because of this tap.
    unlockSpeaker();
    useJustNamed.setState({ just: true });
    useStore.getState().updateProfile({ name: name.trim(), weeklyGoal: goal });
    // Having a name opens Home (src/lib/routes.ts). Opening it here too would draw it twice.
  };

  if (choosing) {
    return (
      <SignInFrame greet>
        <View style={{ flexGrow: 1 }} />
        <TryDemo />
        <View style={{ gap: space.md }}>
          <Button label="Create account" variant="primary" onPress={() => router.push("/account?mode=create")} />
          <Button label="Sign in" onPress={() => router.push("/account?mode=signin")} />
          <GoogleButton mode="signin" onProblem={(why) => why && router.push(`/account?mode=signin&problem=${why}`)} />
          <Button label="Continue as guest" variant="ghost" onPress={() => setAsGuest(true)} />
          <Text style={[s.hint, { textAlign: "center" }]}>{text.guests}</Text>
        </View>
        <HandsFreeChoice />
      </SignInFrame>
    );
  }

  return (
    <SignInFrame greet>
      <View style={s.form}>
        <Text style={s.label}>What should I call you?</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          onSubmitEditing={go}
          placeholder="Your name"
          placeholderTextColor={colors.textFaint}
          maxLength={40}
          autoFocus={Platform.OS === "web"}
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
              aria-checked={g === goal}
              style={[s.goal, g === goal && s.goalOn]}
            >
              <Text style={[s.goalText, g === goal && { color: colors.onAccent }]}>{g}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.hint}>You can change this any time in Me.</Text>
      </View>
      {supabase === null ? (
        <>
          <TryDemo />
          <HandsFreeChoice />
        </>
      ) : null}
      <View style={{ flexGrow: 1, minHeight: space.xl }} />
      <Button label="Let's go" icon="arrow-forward" variant="primary" onPress={go} disabled={!ready} />
    </SignInFrame>
  );
}

/** Opens the demo. It stands apart from the ways to sign in, because it isn't one of them. */
function TryDemo() {
  const text = useSignInText();
  // On the website the page loads again. In the app, the demo has a name, so Home opens by itself.
  const open = () => void enterDemo();
  const [over, setOver] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Try the demo" onPress={open} onHoverIn={() => setOver(true)} onHoverOut={() => setOver(false)} onFocus={() => setOver(true)} onBlur={() => setOver(false)} style={({ pressed }) => [s.demo, over && { backgroundColor: colors.accentSoft }, pressed && { opacity: 0.75 }]}>
      <Icon name="play-circle-outline" size={24} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={s.demoTitle}>Try the demo</Text>
        <Text style={s.hint}>{text.demo}</Text>
      </View>
      <Icon name="chevron-forward" size={18} color={colors.textMuted} />
      {over ? (
        <View style={s.note} pointerEvents="none" role="tooltip">
          <Text style={s.noteText}>This account has sample data: made-up workouts, past lifts and records.</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const s = themedStyles(() => ({
  form: { gap: space.sm },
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
  demo: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.accent, marginBottom: space.lg },
  /** Above the button, so it covers nothing that can be pressed. */
  note: { position: "absolute", left: -1, right: -1, bottom: "100%", marginBottom: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.text },
  noteText: { color: colors.bg, fontSize: 13, lineHeight: 18, fontWeight: "600" },
  demoTitle: { color: colors.text, fontSize: 15, fontWeight: "700" },
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 21 },
}));
