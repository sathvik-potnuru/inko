/** First screen on a new install: asks for a name, then opens Home. */
import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text, TextInput } from "../components/Text";
import { Button } from "../components/ui";
import { useStore } from "../store";
import { colors, radius, space, themedStyles } from "../theme";

const GOALS = [2, 3, 4, 5, 6];

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useStore((s) => s.profile);
  const [name, setName] = useState(profile.name);
  const [goal, setGoal] = useState(profile.weeklyGoal);
  const ready = name.trim().length > 0;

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

      <View style={{ gap: space.sm }}>
        <Text style={s.hello}>Namaste!</Text>
        <Text style={s.lead}>Main Inko hoon, tumhara gym buddy. I'll remember every set so you can just lift.</Text>
      </View>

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
    </KeyboardAvoidingView>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.xl, gap: space.xl },
  brand: { flexDirection: "row", alignItems: "center", gap: space.sm },
  logo: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  logoText: { color: colors.onAccent, fontSize: 20, fontWeight: "800" },
  wordmark: { color: colors.text, fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  hello: { color: colors.text, fontSize: 34, fontWeight: "800", letterSpacing: -1 },
  lead: { color: colors.textMuted, fontSize: 16, lineHeight: 23 },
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
