import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLanguage } from "../language";
import { MAX_WIDTH, themed, useColors, useTheme, type ThemeChoice } from "../theme";

export function Txt({ children, style, bold, muted }: {
  children: ReactNode; style?: StyleProp<TextStyle>; bold?: boolean; muted?: boolean;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Text style={[styles.text, bold && styles.bold, muted && { color: colors.muted }, style]}>
      {children}
    </Text>
  );
}

export function Heading({ children, large }: { children: ReactNode; large?: boolean }) {
  const styles = useStyles();
  return (
    <Text role="heading" style={[styles.text, styles.heading, large && styles.large]}>{children}</Text>
  );
}

export function Button({ label, onPress, kind = "main", disabled, style }: {
  label: string; onPress: () => void; kind?: "main" | "plain" | "danger"; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const colors = useColors();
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
      <Txt bold style={{ fontSize: 18, lineHeight: 26, textAlign: "center", color: kind === "main" ? colors.onAccent : kind === "danger" ? colors.danger : colors.text }}>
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

const THEMES: readonly ThemeChoice[] = ["light", "dark", "auto"];

export function ThemePicker() {
  const { choice, choose } = useTheme();
  const { t } = useLanguage();
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {THEMES.map((value) => (
        <Chip key={value} label={t(value)} selected={value === choice} onPress={() => choose(value)} />
      ))}
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable role="button" aria-selected={selected} onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Txt bold style={{ color: selected ? colors.onMark : colors.text }}>{label}</Txt>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Bar({ done, target }: { done: number; target: number }) {
  const styles = useStyles();
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.min(1, done / target) * 100}%` }]} />
    </View>
  );
}

/** A scrolling page with safe edges, kept narrow on wide windows. */
export function Page({ children, footer, noTabs }: {
  children: ReactNode; footer?: ReactNode;
  /** The tab bar normally covers the phone's bottom edge. Without it, we do. */
  noTabs?: boolean;
}) {
  const styles = useStyles();
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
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

const useStyles = themed((colors, fonts) => ({
  text: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, top: 16 * fonts.shift, color: colors.text },
  bold: { fontFamily: fonts.bold },
  heading: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28, top: 20 * fonts.shift },
  large: { fontSize: 32, lineHeight: 42, top: 32 * fonts.shift },
  button: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  main: { backgroundColor: colors.accent },
  plain: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  chip: { flex: 1, height: 48, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  chipOn: { backgroundColor: colors.mark, borderColor: colors.mark },
  card: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1.5, borderColor: colors.line, padding: 16, gap: 10 },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.raised, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 5, backgroundColor: colors.mark },
  page: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", paddingHorizontal: 20, paddingBottom: 32, gap: 16 },
  footer: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", paddingHorizontal: 20, paddingVertical: 12 },
}));
