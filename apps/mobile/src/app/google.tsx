/** Where Google sends people back to. It finishes signing in, then opens Home or goes back to the form. */
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { askAboutPhoneWorkouts } from "../components/askAboutPhoneWorkouts";
import { SignInFrame } from "../components/SignInFrame";
import { Text } from "../components/Text";
import { finishGoogle, type GoogleReturn } from "../lib/google";
import { notify } from "../lib/platform";
import { colors, font, space } from "../theme";

/** Google's code works only once, so the page must not use it twice, even if it's drawn again. */
let finishing: Promise<GoogleReturn> | null = null;

async function askAddPhone(count: number): Promise<boolean | null> {
  const choice = await askAboutPhoneWorkouts(count);
  return choice === "cancel" ? null : choice === "add";
}

export default function Google() {
  const router = useRouter();
  useEffect(() => {
    let here = true;
    finishing ??= finishGoogle(window.location.href, askAddPhone).finally(() => (finishing = null));
    void finishing.then((end) => {
      if (!here || end.state === "leaving") return;
      // Home sends anyone without a name to the welcome screen, which then asks for it.
      if (end.state === "done" && end.joined) {
        notify(
          "You now sign in with Google",
          "This email already had an Inko account, so we joined the two. To keep it safe, the old password no longer works and sharing in your spaces is off. You can turn sharing on again in each space.",
        );
      }
      if (end.state === "done" || end.mode === null) return router.replace("/");
      const why = end.state === "failed" ? `&problem=${end.result.problem ?? "unknown"}` : "";
      router.replace(`/account?mode=${end.mode}${why}`);
    });
    return () => {
      here = false;
    };
  }, [router]);

  return (
    <SignInFrame>
      <View style={{ alignItems: "center", gap: space.lg, paddingVertical: space.xxl }}>
        <ActivityIndicator color={colors.accent} />
        <Text style={font.body}>Signing you in…</Text>
      </View>
    </SignInFrame>
  );
}
