import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";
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
import { colors, font, MAX_WIDTH } from "../theme";

if (Platform.OS === "web" && typeof document !== "undefined") {
  document.documentElement.style.backgroundColor = colors.frame;
  document.body.style.backgroundColor = colors.frame;
}

export default function RootLayout() {
  const [state, setState] = useState<"loading" | "ready" | Error>("loading");
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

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
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" options={{ gestureEnabled: false, animation: "fade" }} />
        <Stack.Screen name="workout" options={{ animation: "slide_from_bottom", gestureEnabled: true }} />
        <Stack.Screen name="exercises" options={{ animation: "slide_from_bottom" }} />
      </Stack>
      <Keypad />
      <DialogHost />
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

const s = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.frame, alignItems: "center" },
  inner: {
    flex: 1,
    width: "100%",
    maxWidth: MAX_WIDTH,
    backgroundColor: colors.bg,
    overflow: "hidden",
    ...(Platform.OS === "web" ? { borderLeftWidth: 1, borderRightWidth: 1, borderColor: "#17181D" } : null),
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 },
});
