/** Email and password, for creating an account or signing in. Opened from the welcome screen and from Me. */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, View } from "react-native";
import { showDialog } from "../components/Dialog";
import { Text, TextInput } from "../components/Text";
import { Button, IconButton, Screen } from "../components/ui";
import { checkForm, createAccount, MIN_PASSWORD, signIn, signInAgain, type AccountResult } from "../lib/account";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";

/** "again" is for this phone's own account, so the email can't be changed. */
type Mode = "create" | "signin" | "again";

const TEXTS: Record<Mode, { title: string; body: string; button: string }> = {
  create: {
    title: "Create account",
    body: "Your workouts are saved to your account, so you can sign in on any phone.",
    button: "Create account",
  },
  signin: { title: "Sign in", body: "Your workouts and routines will be downloaded to this phone.", button: "Sign in" },
  again: { title: "Sign in again", body: "Your workouts are still on this phone. Enter your password to keep saving them.", button: "Sign in" },
};

/** Asks what to do with workouts a guest logged here before signing in. */
function askAboutPhoneWorkouts(count: number): Promise<"add" | "drop" | "cancel"> {
  return new Promise((resolve) =>
    showDialog({
      title: "Add this phone's workouts?",
      message: `There ${count === 1 ? "is 1 workout" : `are ${count} workouts`} on this phone from before you signed in. If you don't add ${count === 1 ? "it" : "them"}, ${count === 1 ? "it" : "they"} will be removed from this phone.`,
      onClose: () => resolve("cancel"),
      buttons: [
        { label: "Cancel", onPress: () => resolve("cancel") },
        { label: "Don't add", onPress: () => resolve("drop") },
        { label: "Add to my account", tone: "primary", onPress: () => resolve("add") },
      ],
    }),
  );
}

export default function Account() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const accountEmail = useStore((s) => s.accountEmail);
  const [creating, setCreating] = useState(params.mode === "create");
  const mode: Mode = accountEmail ? "again" : creating ? "create" : "signin";
  const [email, setEmail] = useState(accountEmail ?? "");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const texts = TEXTS[mode];

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const run = async (): Promise<AccountResult | null> => {
    if (mode === "again") return signInAgain(password);
    if (mode === "create") return createAccount(email, password);
    const count = useStore.getState().workouts.length;
    const choice = count > 0 ? await askAboutPhoneWorkouts(count) : "add";
    return choice === "cancel" ? null : signIn(email, password, choice === "add");
  };

  const submit = async () => {
    if (busy) return;
    const wrong = checkForm(email, password, mode === "create");
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    const result = await run();
    setBusy(false);
    if (!result) return;
    if (!result.ok) return setProblem(result.message);
    // Home sends anyone without a name to the welcome screen, which then asks for it.
    if (router.canDismiss()) router.dismissAll();
    router.replace("/");
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <Screen title={texts.title} right={<IconButton name="close" label="Close" size={26} onPress={leave} />} bottomSpace={space.xxl}>
        <Text style={s.body}>{texts.body}</Text>

        <Text style={s.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          editable={mode !== "again" && !busy}
          accessibilityLabel="Email"
          placeholder="you@example.com"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          style={[s.input, mode === "again" && { color: colors.textMuted }]}
        />

        <Text style={s.label}>Password</Text>
        <View style={s.password}>
          <TextInput
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={() => void submit()}
            editable={!busy}
            accessibilityLabel="Password"
            placeholder={mode === "create" ? `At least ${MIN_PASSWORD} characters` : "Your password"}
            placeholderTextColor={colors.textFaint}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={mode === "create" ? "new-password" : "current-password"}
            // Longer ones are cut off by the way Supabase stores passwords.
            maxLength={72}
            returnKeyType="done"
            style={[s.input, { paddingRight: 52 }]}
          />
          <View style={s.eye}>
            <IconButton name={visible ? "eye-off-outline" : "eye-outline"} label={visible ? "Hide password" : "Show password"} onPress={() => setVisible(!visible)} />
          </View>
        </View>

        {mode === "create" ? <Text style={s.hint}>Keep your password safe. Inko can't reset it for you yet.</Text> : null}
        {problem ? (
          <Text style={s.problem} accessibilityRole="alert">
            {problem}
          </Text>
        ) : null}

        <Button label={busy ? "One moment…" : texts.button} variant="primary" onPress={() => void submit()} disabled={busy} style={{ marginTop: space.xl }} />
        {busy ? <ActivityIndicator color={colors.accent} style={{ marginTop: space.lg }} /> : null}
        {mode !== "again" && !busy ? (
          <Button
            label={creating ? "I already have an account" : "Create a new account"}
            variant="ghost"
            style={{ marginTop: space.sm }}
            onPress={() => {
              setCreating(!creating);
              setProblem(null);
            }}
          />
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const s = themedStyles(() => ({
  body: { ...font.small, fontSize: 15, lineHeight: 23 },
  label: { color: colors.text, fontSize: 15, fontWeight: "600", marginTop: space.lg, marginBottom: space.sm },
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
  password: { justifyContent: "center" },
  eye: { position: "absolute", right: space.sm },
  hint: { color: colors.textMuted, fontSize: 13, marginTop: space.sm },
  problem: { color: colors.danger, fontSize: 15, fontWeight: "600", marginTop: space.lg, lineHeight: 22 },
}));
