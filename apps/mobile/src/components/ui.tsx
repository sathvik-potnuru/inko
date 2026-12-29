/** Small building blocks shared by every screen. */
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRef, type ComponentProps, type ReactNode, type Ref, type RefObject } from "react";
import { Pressable, ScrollView, View, type HostInstance, type ScrollViewInstance, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { CountUp } from "./CountUp";
import { Text } from "./Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLayout } from "../lib/layout";
import { colors, font, inkOn, MAX_PAGE, plate, radius, space, themedStyles } from "../theme";

export type IconName = ComponentProps<typeof Ionicons>["name"];

export function Icon({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

/** For pages with their own header: lines them up with the others on the website. Nothing in the app. */
export function usePageStyle(): StyleProp<ViewStyle> {
  const layout = useLayout();
  if (layout === "app") return null;
  return [styles.webPage, { paddingHorizontal: layout === "wide" ? space.lg : layout === "medium" ? space.sm : 0 }];
}

/** A scrolling page with safe-area padding and room for the tab bar and workout bar. */
export function Screen({
  children,
  title,
  right,
  header: customHeader,
  scroll = true,
  bottomSpace = 140,
  wholeWidth,
  startAt = 0,
  onScrollTo,
  pinned,
  scrollRef,
}: {
  children: ReactNode;
  title?: string;
  right?: ReactNode;
  /** Replaces the title row, e.g. the Home / Community switch. */
  header?: ReactNode;
  scroll?: boolean;
  bottomSpace?: number;
  /** On the website, no limit on how wide the page gets. */
  wholeWidth?: boolean;
  /** Opens scrolled this far down, for a page that was just drawn again. */
  startAt?: number;
  /** `atEnd`: the page can't scroll any further. */
  onScrollTo?: (y: number, atEnd: boolean) => void;
  /** Under the title, and stays at the top while the rest scrolls. */
  pinned?: ReactNode;
  scrollRef?: RefObject<ScrollViewInstance | null>;
}) {
  const ownRef = useRef<ScrollViewInstance>(null);
  const scroller = scrollRef ?? ownRef;
  const started = useRef(startAt === 0);
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const web = layout !== "app";
  const sides = layout === "wide" ? space.xxl : layout === "medium" ? space.xl : space.lg;
  const header = customHeader ?? (title ? (
    <View style={styles.header}>
      <Text style={[font.title, web && styles.pageTitle]} accessibilityRole="header">{title}</Text>
      {right}
    </View>
  ) : null);
  if (!scroll) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + space.md }]}>
        {header}
        {children}
      </View>
    );
  }
  return (
    <ScrollView
      ref={scroller}
      onScroll={onScrollTo && (({ nativeEvent: e }) => onScrollTo(e.contentOffset.y, e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - 2))}
      scrollEventThrottle={32}
      onContentSizeChange={() => {
        if (started.current) return;
        started.current = true;
        scroller.current?.scrollTo({ y: startAt, animated: false });
      }}
      stickyHeaderIndices={pinned ? [header ? 1 : 0] : undefined}
      // A pinned row must stop under the phone's clock, not behind it.
      style={[styles.screen, !!pinned && !web && { marginTop: insets.top }]}
      contentContainerStyle={web ? [styles.webPage, { padding: sides }, wholeWidth && { maxWidth: "100%" }] : { paddingTop: (pinned ? 0 : insets.top) + space.md, paddingBottom: bottomSpace, paddingHorizontal: space.lg }}
      keyboardShouldPersistTaps="handled"
    >
      {header}
      {pinned}
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success" | "outline";

export function Button({
  label,
  onPress,
  icon,
  variant = "secondary",
  style,
  small,
  disabled,
  accessibilityLabel,
}: {
  label: string;
  /** When the words alone don't say whom or what it is for, as in a list. */
  accessibilityLabel?: string;
  onPress: () => void;
  icon?: IconName;
  variant?: ButtonVariant;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  disabled?: boolean;
}) {
  const v = buttonColors(variant);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: v.bg, borderColor: v.border },
        pressed && styles.pressed,
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={small ? 16 : 18} color={v.fg} /> : null}
      <Text style={[styles.buttonText, small && { fontSize: 14 }, { color: v.fg }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const buttonColors = (variant: ButtonVariant): { bg: string; fg: string; border: string } => ({
  primary: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
  secondary: { bg: colors.cardRaised, fg: colors.text, border: colors.cardRaised },
  ghost: { bg: "transparent", fg: colors.accent, border: "transparent" },
  danger: { bg: colors.dangerSoft, fg: colors.danger, border: "transparent" },
  success: { bg: colors.success, fg: colors.onSuccess, border: colors.success },
  outline: { bg: "transparent", fg: colors.text, border: colors.border },
})[variant];

export function IconButton({
  name,
  onPress,
  color = colors.textMuted,
  label,
  size = 20,
}: {
  name: IconName;
  onPress: () => void;
  color?: string;
  label: string;
  size?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={font.section}>{children}</Text>
      {right}
    </View>
  );
}

const Plain = ({ value, style }: { value: string; style?: StyleProp<TextStyle> }) => <Text style={style}>{value}</Text>;

/** @param onPress opens what the number is made of. An arrow shows that it can be tapped. */
export function Stat({ label, value, accent, style, ref, onPress, live }: { label: string; value: string; /** Counts up when it comes into view. For a page's own numbers, not for lists of posts. */ live?: boolean; accent?: boolean; style?: StyleProp<ViewStyle>; ref?: Ref<HostInstance>; onPress?: () => void }) {
  const Value = live ? CountUp : Plain;
  if (onPress) {
    return (
      <Pressable ref={ref} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.stat, pressed && styles.pressed, style]}>
        <View style={styles.statHead}>
          <Text style={[styles.statLabel, { flexShrink: 1 }]}>{label}</Text>
          <Icon name="chevron-forward" size={14} color={colors.textMuted} />
        </View>
        <Value style={[styles.statValue, accent && { color: colors.accent }]} value={value} />
      </Pressable>
    );
  }
  return (
    <View ref={ref} style={[styles.stat, style]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Value style={[styles.statValue, accent && { color: colors.accent }]} value={value} />
    </View>
  );
}

export function Chip({ label, active, onPress, color, raised }: { label: string; /** Sits on a card. */ raised?: boolean; active?: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      aria-pressed={!!active}
      style={[styles.chip, raised && { backgroundColor: colors.cardRaised }, active && { backgroundColor: color ?? colors.accent, borderColor: color ?? colors.accent }]}
    >
      <Text style={[styles.chipText, active && { color: color ? inkOn(color) : colors.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

/** An on and off switch with its words beside it. The whole row can be tapped. */
export function Toggle({ label, hint, on, onChange, disabled }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      aria-checked={on}
      accessibilityState={{ checked: on, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onChange(!on)}
      style={({ pressed }) => [styles.toggle, (pressed || disabled) && { opacity: 0.6 }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[font.body, { fontWeight: "700" }]}>{label}</Text>
        {hint ? <Text style={font.small}>{hint}</Text> : null}
      </View>
      <View style={[styles.track, on && { backgroundColor: colors.accent }]}>
        <View style={[styles.knob, on && { backgroundColor: colors.onAccent, alignSelf: "flex-end" }]} />
      </View>
    </Pressable>
  );
}

export function Empty({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={32} color={colors.textFaint} />
      <Text style={[font.heading, { textAlign: "center" }]}>{title}</Text>
      <Text style={[font.small, { textAlign: "center" }]}>{body}</Text>
      {action}
    </View>
  );
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[font.small, style]}>{children}</Text>;
}

export const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  /** The website's pages: the whole window, up to a limit. */
  webPage: { width: "100%", maxWidth: MAX_PAGE, alignSelf: "center" },
  pageTitle: { fontSize: 44, lineHeight: 48 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: space.lg, minHeight: 40 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20 },
  pressed: { opacity: 0.75 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    minHeight: 54,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  buttonSmall: { minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.md },
  buttonText: { fontSize: 16, fontWeight: "700" },
  iconButton: { padding: 6, borderRadius: radius.sm },
  section: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 28, marginBottom: space.md, minHeight: 28 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, gap: 4 },
  statHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 },
  statLabel: { fontSize: 12, color: colors.textMuted, fontWeight: "500" },
  statValue: { ...plate, fontSize: 40, lineHeight: 42, color: colors.text, fontVariant: ["tabular-nums"] },
  chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: colors.card },
  chipText: { fontSize: 14, color: colors.text, fontWeight: "600" },
  toggle: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 48 },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: colors.border },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.text },
  empty: { alignItems: "center", gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.lg },
}));
