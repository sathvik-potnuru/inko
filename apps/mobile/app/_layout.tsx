import { Baloo2_500Medium } from "@expo-google-fonts/baloo-2/500Medium";
import { Baloo2_700Bold } from "@expo-google-fonts/baloo-2/700Bold";
import { useFonts } from "expo-font";
import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Platform, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Mascot } from "../src/components/Mascot";
import { Txt } from "../src/components/ui";
import { Welcome } from "../src/components/Welcome";
import { StoreProvider, useStore } from "../src/store";
import { fonts, ThemeProvider, useColors, useTheme } from "../src/theme";

export default function Layout() {
  return (
    <ThemeProvider>
      <App />
    </ThemeProvider>
  );
}

function App() {
  const { scheme, ready } = useTheme();
  const [loaded, failed] = useFonts({ Baloo2_500Medium, Baloo2_700Bold });
  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <StoreProvider fallback={(load) => <Waiting text={load === "failed" ? "Inko couldn't read your saved log. Nothing was changed. Close the app and open it again." : null} />}>
        {/* If the font can't load, the system font is fine. */}
        {ready && (loaded || failed) ? <Screens /> : <Waiting text={null} />}
      </StoreProvider>
    </SafeAreaProvider>
  );
}

function Waiting({ text }: { text: string | null }) {
  const colors = useColors();
  // The web page is built before we know the theme, so CSS colours it instead.
  const backgroundColor = Platform.OS === "web" ? undefined : colors.bg;
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 32, backgroundColor }}>
      <Mascot />
      {text ? <Txt style={{ textAlign: "center" }}>{text}</Txt> : null}
    </View>
  );
}

function icon(path: string) {
  return function TabIcon({ color }: { color: unknown }) {
    return (
      <Svg width={26} height={26} viewBox="0 0 24 24">
        <Path d={path} stroke={color as string} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    );
  };
}
const TodayIcon = icon("M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12");
const CalendarIcon = icon("M4 6h16v14H4zM4 11h16M8 3v4M16 3v4");
const GoalsIcon = icon("M6 21V4M6 4h12l-3 4 3 4H6");

function Screens() {
  const colors = useColors();
  const { state } = useStore();
  const { bottom } = useSafeAreaInsets();
  if (state.name === null) return <Welcome />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { height: 64 + bottom, paddingTop: 4, backgroundColor: colors.card, borderTopColor: colors.line },
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 20 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today", tabBarIcon: TodayIcon }} />
      <Tabs.Screen name="calendar" options={{ title: "Calendar", tabBarIcon: CalendarIcon }} />
      <Tabs.Screen name="goals" options={{ title: "Goals", tabBarIcon: GoalsIcon }} />
    </Tabs>
  );
}
