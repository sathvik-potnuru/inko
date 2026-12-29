import { useFonts } from "expo-font";
import { Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Fragment, useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { ActivityIndicator, Appearance, Platform, useColorScheme, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AskHost } from "../components/AskInko";
import { DemoFrame } from "../components/DemoBar";
import { DialogHost } from "../components/Dialog";
import { DemoHost } from "../components/ExerciseDemo";
import { Keypad } from "../components/Keypad";
import { Guide } from "../components/Guide";
import { loadFont, startFonts } from "../components/fonts";
import { setLettering, Text } from "../components/Text";
import { Shell } from "../components/web/Shell";
import { ViewSwitch } from "../components/web/ViewSwitch";
import { start } from "../lib/demo";
import { hasMenu, useLayout, usesWholeWindow } from "../lib/layout";
import { startReminders } from "../lib/notifications";
import { BEFORE_PAGES, INSIDE_PAGES, isIn, OPEN_PAGES } from "../lib/routes";
import { startSync } from "../lib/sync";
import { useStore } from "../store";
import type { FontId } from "../lib/lettering";
import { colors, font, MAX_WIDTH, setTheme, themedStyles } from "../theme";

/** How some pages open. The others slide in from the side. */
const PAGE_OPTIONS: Record<string, ComponentProps<typeof Stack.Screen>["options"]> = {
  welcome: { gestureEnabled: false, animation: "fade" },
  account: { animation: "slide_from_bottom" },
  workout: { animation: "slide_from_bottom", gestureEnabled: true },
  exercises: { animation: "slide_from_bottom" },
};
const page = (name: string) => <Stack.Screen key={name} name={name} options={PAGE_OPTIONS[name]} />;

export default function RootLayout() {
  const [state, setState] = useState<"loading" | "ready" | Error>("loading");
  const [fontsLoaded, fontError] = useFonts(startFonts);

  const choice = useStore((st) => st.theme);
  const phone = useColorScheme() === "light" ? "light" : "dark";
  const scheme = choice === "auto" ? phone : choice;
  const look = useStore((st) => st.looks[scheme]);
  const lettering = useStore((st) => st.lettering);
  const inside = useStore((st) => isIn(st.profile));
  // The font being drawn. A new one takes over once its files are here, so words never jump through a wrong font.
  const [ready, setReady] = useState<FontId | null>(null);
  const shown = { ...lettering, font: ready ?? "noto" };
  setLettering(shown);
  const themeKey = `${setTheme(scheme, look)}:${JSON.stringify(shown)}`;

  // Tells the system too, so the keyboard, scroll bars and page edges match.
  useEffect(() => {
    if (Platform.OS === "web") {
      document.documentElement.style.colorScheme = scheme;
      document.documentElement.style.backgroundColor = colors.frame;
      document.body.style.backgroundColor = colors.frame;
    } else {
      Appearance.setColorScheme(choice === "auto" ? "unspecified" : choice);
    }
  }, [scheme, choice, themeKey]);

  useEffect(() => {
    start().then(
      () => setState("ready"),
      (e: unknown) => setState(e instanceof Error ? e : new Error(String(e))),
    );
  }, []);

  useEffect(() => {
    if (state !== "ready") return;
    let old = false;
    // A font that can't be loaded gives way to Inko's own; it never blocks the app.
    void loadFont(lettering.font).then((ok) => !old && setReady(ok ? lettering.font : "noto"));
    return () => {
      old = true;
    };
  }, [state, lettering.font]);

  useEffect(() => {
    if (state !== "ready") return;
    const stops = [startSync(), startReminders()];
    return () => stops.forEach((stop) => stop());
  }, [state]);

  // A font that fails to load falls back to the system font; it never blocks the app.
  if (state !== "ready" || ready === null || (!fontsLoaded && !fontError)) {
    return (
      <PhoneFrame>
        <View style={s.center}>
          {state instanceof Error ? (
            <>
              <Text style={font.heading}>Couldn't open Inko's data</Text>
              <Text style={[font.small, { textAlign: "center" }]}>{state.message}</Text>
            </>
          ) : (
            <ActivityIndicator color={colors.accent} />
          )}
        </View>
      </PhoneFrame>
    );
  }

  return (
    <PhoneFrame>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {/* A new key redraws every screen in the new colours. */}
      <Fragment key={themeKey}>
        <DemoFrame>
          <Shell>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
              {/* When someone comes in or logs out, the guards swap by themselves, so no page has to redirect. */}
              <Stack.Protected guard={inside} redirectTo="welcome">
                {INSIDE_PAGES.map(page)}
              </Stack.Protected>
              <Stack.Protected guard={!inside} redirectTo="(tabs)">
                {BEFORE_PAGES.map(page)}
              </Stack.Protected>
              {OPEN_PAGES.map(page)}
            </Stack>
          </Shell>
        </DemoFrame>
        <Guide />
        <Keypad />
        <DemoHost />
        <AskHost />
        <DialogHost />
      </Fragment>
    </PhoneFrame>
  );
}

/** Keeps the installed app at phone width. The website uses the whole window. */
function PhoneFrame({ children }: { children: ReactNode }) {
  const layout = useLayout();
  const path = usePathname();
  const whole = usesWholeWindow(layout, path);
  return (
    <GestureHandlerRootView style={s.outer}>
      <View style={[s.inner, whole && s.whole]}>{children}</View>
      {/* The website's top bar has it too, but the phone app and the sign-in pages have no such bar. */}
      {Platform.OS === "web" && !hasMenu(layout, path) ? (
        <View style={s.view}>
          <ViewSwitch />
        </View>
      ) : null}
    </GestureHandlerRootView>
  );
}

const s = themedStyles(() => ({
  outer: { flex: 1, backgroundColor: colors.frame, alignItems: "center" },
  inner: {
    flex: 1,
    width: "100%",
    maxWidth: MAX_WIDTH,
    backgroundColor: colors.bg,
    overflow: "hidden",
    ...(Platform.OS === "web" ? { borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border } : null),
  },
  whole: { maxWidth: "100%", borderLeftWidth: 0, borderRightWidth: 0 },
  view: { position: "absolute", left: 16, bottom: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 },
}));
