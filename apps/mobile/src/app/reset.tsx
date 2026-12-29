/** "Forgot password": asks for the email, and is also where the link in that email opens. */
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { SignInFrame, useSignInText } from "../components/SignInFrame";
import { Text, TextInput } from "../components/Text";
import { Button } from "../components/ui";
import { checkForm } from "../lib/account";
import { canResetPassword, readResetLink, sendResetLink, setNewPassword } from "../lib/resetPassword";
import { RESET_TEXT } from "../lib/resetText";
import { MIN_PASSWORD, type SignInProblem } from "../lib/signInText";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";

export default function Reset() {
  const router = useRouter();
  const texts = useSignInText();
  const text = RESET_TEXT[useStore((st) => st.language) ?? "en"];
  const [opened] = useState(() => (Platform.OS === "web" ? readResetLink(window.location.hash) : null));
  const [link, setLink] = useState(opened === "expired" ? null : opened);
  const [problem, setProblem] = useState<SignInProblem | "linkExpired" | null>(opened === "expired" ? "linkExpired" : null);
  const [email, setEmail] = useState(useStore.getState().accountEmail ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"sent" | "changed" | null>(null);

  // The address can open the account, so it shouldn't stay in the browser's history.
  // The router keeps the part after "#" too and would put it back, so it has to forget it first.
  useEffect(() => {
    if (!opened) return;
    router.setParams({ "#": undefined });
    const clean = () => window.location.hash && window.history.replaceState(window.history.state, "", window.location.pathname);
    clean();
    const again = setTimeout(clean, 300);
    return () => clearTimeout(again);
  }, [opened, router]);

  const signIn = () => router.replace(useStore.getState().accountEmail ? "/account?mode=again" : "/account?mode=signin");
  const submit = async () => {
    if (busy) return;
    const wrong = link ? checkForm("a@b.co", password, true) : checkForm(email, "not asked", false);
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    const result = link ? await setNewPassword(link, password) : await sendResetLink(email);
    setBusy(false);
    setProblem(result);
    if (result === "linkExpired") setLink(null);
    if (!result) setDone(link ? "changed" : "sent");
  };

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const shared = { placeholderTextColor: colors.textFaint, autoCapitalize: "none", autoCorrect: false, editable: !busy, onSubmitEditing: () => void submit(), returnKeyType: "done" } as const;
  return (
    <SignInFrame onClose={leave}>
      <Text style={s.title} accessibilityRole="header">
        {link ? "New password" : "Forgot password"}
      </Text>
      <Text style={s.body} accessibilityRole={done ? "alert" : undefined}>
        {done ? text[done] : link ? text.choose : canResetPassword ? text.ask : texts.keepSafe}
      </Text>
      {done || (!link && !canResetPassword) ? null : (
        <>
          <Text style={s.label}>{link ? "New password" : "Email"}</Text>
          {link ? (
            <TextInput {...shared} key="password" value={password} onChangeText={setPassword} accessibilityLabel="New password" placeholder={`At least ${MIN_PASSWORD} characters`} secureTextEntry autoComplete="new-password" maxLength={72} style={s.input} />
          ) : (
            <TextInput {...shared} key="email" value={email} onChangeText={setEmail} accessibilityLabel="Email" placeholder="you@example.com" autoComplete="email" inputMode="email" maxLength={254} style={s.input} />
          )}
          {problem ? (
            <Text style={s.problem} accessibilityRole="alert">
              {problem === "linkExpired" ? text.linkExpired : texts.problems[problem]}
            </Text>
          ) : null}
          <Button label={busy ? "One moment…" : link ? "Save new password" : "Send link"} variant="primary" disabled={busy} onPress={() => void submit()} style={{ marginTop: space.xl }} />
        </>
      )}
      <Button label="Sign in" variant={done === "changed" ? "primary" : "ghost"} disabled={busy} onPress={signIn} style={{ marginTop: done === "changed" ? space.xl : space.sm }} />
    </SignInFrame>
  );
}

const s = themedStyles(() => ({
  title: { ...font.title, fontSize: 28, lineHeight: 38 },
  body: { ...font.small, fontSize: 15, lineHeight: 24 },
  label: { color: colors.text, fontSize: 15, fontWeight: "600", marginTop: space.lg, marginBottom: space.sm },
  input: { backgroundColor: colors.card, color: colors.text, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: 15, fontSize: 17, borderWidth: 1, borderColor: colors.border },
  problem: { color: colors.danger, fontSize: 15, fontWeight: "600", marginTop: space.sm, lineHeight: 24 },
}));
