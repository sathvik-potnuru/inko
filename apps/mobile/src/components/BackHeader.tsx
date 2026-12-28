/** The top of a page opened from another one: a way back, its name and a line under it. */
import { useRouter, type Href } from "expo-router";
import { View } from "react-native";
import { colors, font, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { IconButton } from "./ui";

/** @param home where Back goes when the page was opened from a link, with nothing before it */
export function BackHeader({ title, hint, home }: { title: string; hint?: string; home: Href }) {
  const router = useRouter();
  return (
    <View style={s.top}>
      <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace(home))} size={24} color={colors.text} />
      <View style={{ flex: 1 }}>
        <Text style={font.heading} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        {hint ? <Text style={font.small}>{hint}</Text> : null}
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
}));
