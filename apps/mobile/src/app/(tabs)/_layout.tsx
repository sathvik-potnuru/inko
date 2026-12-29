import { Redirect, Tabs, usePathname } from "expo-router";
import { StyleSheet, View, type ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActiveWorkoutBar } from "../../components/ActiveWorkoutBar";
import { Icon, type IconName } from "../../components/ui";
import { SHOWCASE_PATH } from "../../lib/embed";
import { useLayout } from "../../lib/layout";
import { useStore } from "../../store";
import { colors } from "../../theme";

const TAB_HEIGHT = 62;

function tab(title: string, icon: IconName) {
  return {
    title,
    tabBarIcon: ({ color, focused }: { color: ColorValue; focused: boolean }) => (
      <Icon
        name={focused ? icon : (`${icon}-outline` as IconName)}
        size={22}
        color={typeof color === "string" ? color : colors.textMuted}
      />
    ),
  };
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const named = useStore((st) => st.profile.name.length > 0);
  const path = usePathname();
  const app = useLayout() === "app";
  // On the website, visitors first see what Inko does. The app goes straight to Welcome.
  if (!named) return <Redirect href={app ? "/welcome" : SHOWCASE_PATH} />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            display: app ? "flex" : "none", // The website has a menu instead.
            backgroundColor: colors.bg,
            borderTopColor: colors.border,
            borderTopWidth: StyleSheet.hairlineWidth,
            height: TAB_HEIGHT + insets.bottom,
            paddingTop: 6,
          },
          tabBarLabelStyle: { fontSize: 11, lineHeight: 17, fontFamily: "NotoSans_600SemiBold" },
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen name="index" options={tab("Home", "home")} />
        <Tabs.Screen name="train" options={tab("Train", "barbell")} />
        <Tabs.Screen name="progress" options={tab("Progress", "stats-chart")} />
        <Tabs.Screen name="me" options={tab("Me", "person")} />
        {/* Only in the website's menu. In the app, Community is a view of Home. */}
        <Tabs.Screen name="community" options={{ href: null }} />
      </Tabs>
      {/* Home has its own Resume button. */}
      {path === "/" || !app ? null : <ActiveWorkoutBar bottom={TAB_HEIGHT + insets.bottom + 8} />}
    </View>
  );
}
