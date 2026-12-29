/** The line at the top of every page in the demo. It says nothing is saved, and opens the guide. */
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { leaveDemo } from "../lib/demo";
import { useDemo } from "../lib/demoMode";
import { STEPS } from "../lib/guide";
import { notify } from "../lib/platform";
import { colors, space, themedStyles } from "../theme";
import { Text } from "./Text";

/** Puts the line above the app while the demo is on. Outside the demo it changes nothing. */
export function DemoFrame({ children }: { children: ReactNode }) {
  const on = useDemo((st) => st.on);
  const insets = useSafeAreaInsets();
  // The line already keeps clear of the phone's status bar, so the pages below it don't have to.
  return (
    <SafeAreaInsetsContext.Provider value={on ? { ...insets, top: 0 } : insets}>
      {on ? <DemoBar top={insets.top} /> : null}
      <View style={{ flex: 1 }}>{children}</View>
    </SafeAreaInsetsContext.Provider>
  );
}

/** Ends the demo and goes to the welcome screen. */
export function useLeaveDemo() {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    leaveDemo()
      .then(() => Platform.OS !== "web" && router.replace("/welcome"))
      .catch(() => {
        setLeaving(false);
        notify("Couldn't leave the demo", "Your own data couldn't be read from this phone. Close Inko and open it again.");
      });
  };
  return { leave, leaving };
}

function DemoBar({ top }: { top: number }) {
  const done = useDemo((st) => st.done.length);
  const { leave, leaving } = useLeaveDemo();
  return (
    <View style={[s.bar, { paddingTop: top }]}>
      <Text style={s.text} numberOfLines={2}>
        Sample data. Nothing is saved.
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Guide, ${done} of ${STEPS.length} done`} onPress={() => useDemo.setState({ list: true })} style={({ pressed }) => [s.button, pressed && { opacity: 0.7 }]}>
        <Text style={s.guide}>
          Guide {done}/{STEPS.length}
        </Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Exit the demo" disabled={leaving} onPress={leave} style={({ pressed }) => [s.button, pressed && { opacity: 0.7 }]}>
        <Text style={s.exit}>Exit</Text>
      </Pressable>
    </View>
  );
}

const s = themedStyles(() => ({
  bar: { flexDirection: "row", alignItems: "center", paddingLeft: space.lg, paddingRight: space.sm, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  text: { flex: 1, color: colors.text, fontSize: 13, lineHeight: 18, fontWeight: "600" },
  button: { minHeight: 44, minWidth: 44, paddingHorizontal: space.sm, alignItems: "center", justifyContent: "center" },
  guide: { color: colors.accent, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  exit: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
}));
