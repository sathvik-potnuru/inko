/**
 * "Continue with Google". Colours, logo and words follow Google's rules for this
 * button, so they aren't from our theme. It's hidden in the installed app for now,
 * and when the Supabase project hasn't turned Google on.
 */
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Platform, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { startGoogle, type GoogleMode } from "../lib/google";
import type { SignInProblem } from "../lib/signInText";
import { googleAvailable } from "../lib/supabase";
import { colors, isDark, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";

const LIGHT = { fill: "#FFFFFF", border: "#747775", text: "#1F1F1F" };
const DARK = { fill: "#131314", border: "#8E918F", text: "#E3E3E3" };

function Logo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

/**
 * @param or shows "or" below it, when the email form follows
 * @param children a problem with Google, shown right under the button
 * @param onProblem called when Google's page couldn't be opened, and with null before each try
 */
export function GoogleButton({
  mode,
  or = false,
  disabled = false,
  onProblem,
  children,
}: {
  mode: GoogleMode;
  or?: boolean;
  disabled?: boolean;
  onProblem: (problem: SignInProblem | null) => void;
  children?: ReactNode;
}) {
  const [shown, setShown] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    let here = true;
    void googleAvailable().then((on) => here && setShown(on));
    return () => {
      here = false;
    };
  }, []);

  // The browser's Back button can bring this page back exactly as it was left.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const back = () => setLeaving(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  if (!shown) return children;
  const look = isDark() ? DARK : LIGHT;
  const press = async () => {
    onProblem(null);
    setLeaving(true);
    const result = await startGoogle(mode);
    // On the website, Google's page is opening. In the app, its window has closed.
    if (!result && Platform.OS === "web") return;
    setLeaving(false);
    if (result && !result.ok) onProblem(result.problem ?? "unknown");
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: disabled || leaving, busy: leaving }}
        disabled={disabled || leaving}
        onPress={() => void press()}
        style={({ pressed }) => [s.button, { backgroundColor: look.fill, borderColor: look.border }, (pressed || disabled || leaving) && { opacity: 0.6 }]}
      >
        {leaving ? <ActivityIndicator size="small" color={look.text} /> : <Logo />}
        <Text style={[s.label, { color: look.text }]}>Continue with Google</Text>
      </Pressable>
      {children}
      {or ? (
        <View style={s.or}>
          <View style={s.line} />
          <Text style={s.orText}>or</Text>
          <View style={s.line} />
        </View>
      ) : null}
    </>
  );
}

const s = themedStyles(() => ({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
    minHeight: 50,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: space.lg,
  },
  label: { fontSize: 16, fontWeight: "600" },
  or: { flexDirection: "row", alignItems: "center", gap: space.md, marginTop: space.lg },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  orText: { color: colors.textMuted, fontSize: 14 },
}));
