/** Google, or email and password, for creating an account or signing in. Opened from the welcome screen and from Me. */
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { askAboutPhoneWorkouts } from "../components/askAboutPhoneWorkouts";
import { GoogleButton } from "../components/GoogleButton";
import { HandsFreeChoice, SignInFrame, useSignInText } from "../components/SignInFrame";
import { Text, TextInput } from "../components/Text";
import { Button, IconButton } from "../components/ui";
import { checkForm, createAccount, signIn, signInAgain, type AccountResult } from "../lib/account";
import { canResetPassword } from "../lib/resetPassword";
import { needsAccountPage } from "../lib/routes";
import { isProblem, MIN_PASSWORD, PROBLEM_FIELD, type SignInProblem } from "../lib/signInText";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";

/** "again" is for this phone's own account, so the email can't be changed. */
type Mode = "create" | "signin" | "again";

const TITLES: Record<Mode, { title: string; button: string }> = {
  create: { title: "Create account", button: "Create account" },
  signin: { title: "Sign in", button: "Sign in" },
  again: { title: "Sign in again", button: "Sign in" },
};

/** Someone who already has an account here goes Home, unless their login ended. */
export default function Account() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  // Decided once, when the page opens. Creating an account changes the answer while the form is still finishing.
  const [needed] = useState(() => needsAccountPage(useStore.getState().accountEmail, mode));
  return needed ? <AccountForm /> : <Redirect href="/" />;
}

function AccountForm() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; /** Why signing in with Google didn't work. */ problem?: string }>();
  const accountEmail = useStore((s) => s.accountEmail);
  const [creating, setCreating] = useState(params.mode === "create");
  const mode: Mode = accountEmail ? "again" : creating ? "create" : "signin";
  const [email, setEmail] = useState(accountEmail ?? "");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<SignInProblem | null>(isProblem(params.problem) ? params.problem : null);
  // Shown beside the Google button, not under the form.
  const [googleProblem, setGoogleProblem] = useState(isProblem(params.problem));
  const { title, button } = TITLES[mode];
  const text = useSignInText();
  const field = problem && PROBLEM_FIELD[problem];
  const problemText = problem ? (
    <Text style={s.problem} accessibilityRole="alert">
      {text.problems[problem]}
    </Text>
  ) : null;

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
    setGoogleProblem(false);
    const wrong = checkForm(email, password, mode === "create");
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    const result = await run();
    setBusy(false);
    if (!result) return;
    if (!result.ok) return setProblem(result.problem ?? "unknown");
    // Home sends anyone without a name to the welcome screen, which then asks for it.
    if (router.canDismiss()) router.dismissAll();
    router.replace("/");
  };

  return (
    <SignInFrame onClose={leave}>
      <Text style={s.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={s.body}>{text[mode]}</Text>

      <View style={{ marginTop: space.lg }}>
        <GoogleButton
          mode={mode}
          or
          disabled={busy}
          onProblem={(why) => {
            setGoogleProblem(why !== null);
            setProblem(why);
          }}
        >
          {googleProblem ? problemText : null}
        </GoogleButton>
      </View>

      <Text style={s.label}>Email</Text>
      <TextInput
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          if (field === "email") setProblem(null);
        }}
        editable={mode !== "again" && !busy}
        accessibilityLabel="Email"
        placeholder="you@example.com"
        placeholderTextColor={colors.textFaint}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        inputMode="email"
        maxLength={254}
        style={[s.input, mode === "again" && { color: colors.textMuted }, field === "email" && s.wrong]}
      />
      {field === "email" ? problemText : null}

      <Text style={s.label}>Password</Text>
      <View style={s.password}>
        <TextInput
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (field === "password") setProblem(null);
          }}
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
          style={[s.input, { paddingRight: 52 }, field === "password" && s.wrong]}
        />
        <View style={s.eye}>
          <IconButton name={visible ? "eye-off-outline" : "eye-outline"} label={visible ? "Hide password" : "Show password"} onPress={() => setVisible(!visible)} />
        </View>
      </View>

      {field === "password" ? problemText : mode === "create" && !canResetPassword ? <Text style={s.hint}>{text.keepSafe}</Text> : null}
      {field || googleProblem ? null : problemText}

      {mode !== "create" && canResetPassword ? <Button small label="Forgot password?" variant="ghost" disabled={busy} style={s.forgot} onPress={() => router.push("/reset")} /> : null}

      <Button label={busy ? "One moment…" : button} variant="primary" onPress={() => void submit()} disabled={busy} style={{ marginTop: space.xl }} />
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
      {mode !== "again" ? <HandsFreeChoice /> : null}
    </SignInFrame>
  );
}

const s = themedStyles(() => ({
  title: { ...font.title, fontSize: 28, lineHeight: 38 },
  body: { ...font.small, fontSize: 15, lineHeight: 24 },
  wrong: { borderColor: colors.danger },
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
  forgot: { alignSelf: "flex-start", minHeight: 44, marginTop: space.xs },
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 21, marginTop: space.sm },
  problem: { color: colors.danger, fontSize: 15, fontWeight: "600", marginTop: space.sm, lineHeight: 24 },
}));
