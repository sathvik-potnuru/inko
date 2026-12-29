/** Switches a laptop's browser between the website and the phone app's layout. */
import { Pressable } from "react-native";
import { setMobileView, useCanSwitchView, useMobileView } from "../../lib/layout";
import { colors, radius, space, themedStyles } from "../../theme";
import { Text } from "../Text";
import { Icon } from "../ui";

export function ViewSwitch() {
  const mobile = useMobileView((st) => st.on);
  if (!useCanSwitchView()) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={mobile ? "Switch to laptop view" : "Switch to mobile view"}
      onPress={() => setMobileView(!mobile)}
      style={({ pressed }) => [s.button, pressed && { opacity: 0.7 }]}
    >
      <Icon name={mobile ? "desktop-outline" : "phone-portrait-outline"} size={17} color={colors.text} />
      <Text style={s.text}>{mobile ? "Laptop view" : "Mobile view"}</Text>
    </Pressable>
  );
}

const s = themedStyles(() => ({
  button: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  text: { color: colors.text, fontSize: 13, lineHeight: 18, fontWeight: "600" },
}));
