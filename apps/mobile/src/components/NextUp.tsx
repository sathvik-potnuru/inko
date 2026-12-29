/**
 * The top of Home: what to train now, in letters as tall as fit, and the button
 * to start it. It's drawn on the gym picture on the website and on the page in the app.
 */
import { Pressable, View } from "react-native";
import { useLayout } from "../lib/layout";
import { useNextWorkout } from "../lib/useNextWorkout";
import { useSpeakSet } from "../lib/useStartWorkout";
import { voiceAvailable } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, plate, radius, scene, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon } from "./ui";

/** Large, but close enough to the greeting that the two read together. Short names are the largest. Long ones, such as "Upper body strength", still fit in two lines. */
const sizeFor = (title: string, wide: boolean) => {
  const [short, medium, long] = wide ? [96, 80, 60] : [84, 64, 50];
  return title.length <= 8 ? short : title.length <= 16 ? medium : long;
};

export function NextUp({ hello, onPicture = false }: { /** A greeting above the name. */ hello?: string; onPicture?: boolean }) {
  const next = useNextWorkout();
  const speak = useSpeakSet();
  const layout = useLayout();
  const wide = layout === "wide";
  const going = useStore((st) => st.active !== null);
  const size = sizeFor(next.title, wide);
  const ink = onPicture ? { text: scene.text, muted: scene.muted, main: scene.ball, onMain: scene.bg, line: scene.line } : { text: colors.text, muted: colors.textMuted, main: colors.accent, onMain: colors.onAccent, line: colors.border };
  return (
    <View style={s.all}>
      <View>
        {hello ? <Text style={[s.hello, { color: ink.muted }]}>{hello}</Text> : null}
        <Text style={[s.title, { color: ink.text, fontSize: size, lineHeight: size * 0.94 }]} numberOfLines={2} accessibilityRole="header">
          {next.title}
        </Text>
        <Text style={[s.reason, { color: ink.text }]}>{next.reason}</Text>
      </View>
      <View style={s.buttons}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${next.button}, ${next.title}`} onPress={next.go} style={({ pressed }) => [s.start, wide && s.startWide, { backgroundColor: ink.main }, pressed && { opacity: 0.8 }]}>
          <Icon name="play" size={20} color={ink.onMain} />
          <Text style={[s.startText, wide && { fontSize: 18 }, { color: ink.onMain }]} numberOfLines={1}>
            {next.button}
          </Text>
        </Pressable>
        {voiceAvailable ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="Log a set by voice" onPress={() => speak("once")} style={({ pressed }) => [s.side, { borderColor: ink.line }, pressed && { opacity: 0.7 }]}>
              <Icon name="mic" size={24} color={ink.main} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={going ? "Continue hands-free" : "Start hands-free"} onPress={() => speak("hands_free")} style={({ pressed }) => [s.side, wide && s.sideWide, { borderColor: ink.line }, pressed && { opacity: 0.7 }]}>
              <Icon name="headset" size={24} color={ink.main} />
              {/* Only the icon on smaller screens, so the buttons stay in one row. */}
              {wide ? <Text style={[s.sideText, { color: ink.text }]}>Hands-free</Text> : null}
            </Pressable>
          </>
        ) : null}
      </View>
      {next.empty ? (
        <Pressable accessibilityRole="button" onPress={next.empty} hitSlop={8} style={({ pressed }) => [s.other, pressed && { opacity: 0.6 }]}>
          <Text style={[s.otherText, { color: ink.muted }]}>Or start without a routine</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => ({
  all: { gap: space.lg },
  hello: { fontSize: 24, lineHeight: 32, fontWeight: "600", marginBottom: space.xs },
  title: { ...plate },
  reason: { fontSize: 16, lineHeight: 24, marginTop: space.xs },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  /** As wide as its words, then whatever is left. With very large text, the other buttons move below it. */
  start: { flexGrow: 1, flexShrink: 0, maxWidth: 340, minHeight: 60, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingHorizontal: space.sm, borderRadius: radius.md },
  startWide: { flexBasis: 220, paddingHorizontal: space.xl },
  startText: { flexShrink: 1, fontSize: 16, fontWeight: "800" },
  side: { minWidth: 56, minHeight: 60, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, borderRadius: radius.md, borderWidth: 1 },
  sideWide: { paddingHorizontal: space.lg },
  sideText: { fontSize: 16, fontWeight: "700" },
  other: { alignSelf: "flex-start", minHeight: 32, justifyContent: "center" },
  otherText: { fontSize: 14, textDecorationLine: "underline" },
}));
