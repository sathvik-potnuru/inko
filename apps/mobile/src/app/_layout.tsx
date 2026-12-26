import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Appearance, Platform, useColorScheme, View } from "react-native";
import { DialogHost } from "../components/Dialog";
import { Keypad } from "../components/Keypad";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  Text,
} from "../components/Text";
import { boot } from "../db/persist";
import { startSync } from "../lib/sync";
import { useStore } from "../store";
import { colors, font, MAX_WIDTH, setScheme, themedStyles } from "../theme";

export default function RootLayout() {
  const [state, setState] = useState<"loading" | "ready" | Error>("loading");
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  const choice = useStore((st) => st.theme);
  const phone = useColorScheme() === "light" ? "light" : "dark";
  const scheme = choice === "auto" ? phone : choice;
  setScheme(scheme);

  // Tells the system too, so the keyboard, scroll bars and page edges match.
  useEffect(() => {
    if (Platform.OS === "web") {
      document.documentElement.style.colorScheme = scheme;
      document.documentElement.style.backgroundColor = colors.frame;
      document.body.style.backgroundColor = colors.frame;
    } else {
      Appearance.setColorScheme(choice === "auto" ? "unspecified" : choice);
    }
  }, [scheme, choice]);

  useEffect(() => {
    boot().then(
      () => setState("ready"),
      (e: unknown) => setState(e instanceof Error ? e : new Error(String(e))),
    );
  }, []);

  useEffect(() => {
    if (state === "ready") return startSync();
  }, [state]);

  // A font that fails to load falls back to the system font; it never blocks the app.
  if (state !== "ready" || (!fontsLoaded && !fontError)) {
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
      <Fragment key={scheme}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="welcome" options={{ gestureEnabled: false, animation: "fade" }} />
          <Stack.Screen name="workout" options={{ animation: "slide_from_bottom", gestureEnabled: true }} />
          <Stack.Screen name="exercises" options={{ animation: "slide_from_bottom" }} />
        </Stack>
        <Keypad />
        <DialogHost />
      </Fragment>
    </PhoneFrame>
  );
}

/** On a wide screen (web on a laptop) the app sits in the middle at phone width. */
function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <View style={s.outer}>
      <View style={s.inner}>{children}</View>
    </View>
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 },
}));
