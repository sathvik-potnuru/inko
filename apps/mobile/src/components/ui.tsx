import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, MAX_WIDTH } from "../theme";

export function Txt({ children, style, bold, muted }: {
  children: ReactNode; style?: StyleProp<TextStyle>; bold?: boolean; muted?: boolean;
}) {
  return (
    <Text style={[styles.text, bold && { fontFamily: fonts.bold }, muted && { color: colors.muted }, style]}>
      {children}
    </Text>
  );
}

export function Heading({ children, large }: { children: ReactNode; large?: boolean }) {
  return (
    <Text role="heading" style={[styles.text, styles.heading, large && styles.large]}>{children}</Text>
  );
}

export function Button({ label, onPress, kind = "main", disabled, style }: {
  label: string; onPress: () => void; kind?: "main" | "plain" | "danger"; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      role="button"
      disabled={disabled}
      aria-disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === "main" ? styles.main : styles.plain,
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.75 },
        style,
      ]}
    >
      <Txt bold style={{ fontSize: 18, color: kind === "main" ? "#FFFFFF" : kind === "danger" ? colors.red : colors.ink }}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** One row of seven, for choosing training days. */
export function DayPicker({ value, onChange }: { value: number | null; onChange: (days: number) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
        <Chip key={n} label={String(n)} selected={n === value} onPress={() => onChange(n)} />
      ))}
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable role="button" aria-selected={selected} onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Txt bold style={{ color: selected ? "#FFFFFF" : colors.ink }}>{label}</Txt>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Bar({ done, target }: { done: number; target: number }) {
  const full = done >= target;
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.min(1, done / target) * 100}%` }, full && { backgroundColor: colors.green }]} />
    </View>
  );
}

/** A scrolling page with safe edges, kept narrow on wide windows. */
export function Page({ children, footer, noTabs }: {
  children: ReactNode; footer?: ReactNode;
  /** The tab bar normally covers the phone's bottom edge. Without it, we do. */
  noTabs?: boolean;
}) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.page, { paddingTop: top + 20 }]}
      >
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, noTabs && { paddingBottom: bottom + 12 }]}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.ink },
  heading: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28 },
  large: { fontSize: 32, lineHeight: 42 },
  button: { minHeight: 52, paddingHorizontal: 20, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  main: { backgroundColor: colors.red },
  plain: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  chip: { flex: 1, height: 48, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1.5, borderColor: colors.line, padding: 16, gap: 10 },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.yellowSoft, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 5, backgroundColor: colors.yellow },
  page: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", paddingHorizontal: 20, paddingBottom: 32, gap: 16 },
  footer: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", paddingHorizontal: 20, paddingVertical: 12 },
});
