/** Where Google sends people back to. It finishes signing in, then opens Home or goes back to the form. */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { askAboutPhoneWorkouts } from "../components/askAboutPhoneWorkouts";
import { SignInFrame } from "../components/SignInFrame";
import { Text } from "../components/Text";
import { finishGoogle, type GoogleReturn } from "../lib/google";
import { notify } from "../lib/platform";
import { colors, font, space } from "../theme";

/** Google's code works only once, so the page must not use it twice, even if it's drawn again. */
let finishing: { address: string; end: Promise<GoogleReturn> } | null = null;

function finish(address: string): Promise<GoogleReturn> {
  if (finishing?.address === address) return finishing.end;
  const end = finishGoogle(address, askAddPhone).finally(() => {
    if (finishing?.address === address) finishing = null;
  });
  finishing = { address, end };
  return end;
}

/** This page's full address. A phone has none, so it's put together from what the link had. */
function useAddress(): string {
  const { "#": hash = "", ...sent } = useLocalSearchParams<Record<string, string>>();
  return Platform.OS === "web" ? window.location.href : `inko://google?${new URLSearchParams(sent)}#${hash}`;
}

async function askAddPhone(count: number): Promise<boolean | null> {
  const choice = await askAboutPhoneWorkouts(count);
  return choice === "cancel" ? null : choice === "add";
}

export default function Google() {
  const router = useRouter();
  const address = useAddress();
  useEffect(() => {
    let here = true;
    void finish(address).then((end) => {
      if (!here || end.state === "leaving") return;
      // Home sends anyone without a name to the welcome screen, which then asks for it.
      if (end.state === "done" && end.joined) {
        notify(
          "You now sign in with Google",
          "This email already had an Inko account, so we joined the two. To keep it safe, the old password no longer works and sharing in your spaces is off. You can turn sharing on again in each space.",
        );
      }
      // In the app, the pages the person came from are still under this one.
      const under = router.canDismiss();
      if (under) router.dismissAll();
      if (end.state === "done" || end.mode === null) return router.replace("/");
      const why = end.state === "failed" ? `&problem=${end.result.problem ?? "unknown"}` : "";
      const form = `/account?mode=${end.mode}${why}` as const;
      if (under) router.push(form);
      else router.replace(form);
    });
    return () => {
      here = false;
    };
  }, [router, address]);

  return (
    <SignInFrame>
      <View style={{ alignItems: "center", gap: space.lg, paddingVertical: space.xxl }}>
        <ActivityIndicator color={colors.accent} />
        <Text style={font.body}>Signing you in…</Text>
      </View>
    </SignInFrame>
  );
}
