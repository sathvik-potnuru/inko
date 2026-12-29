/**
 * A pill that shows what's chosen and opens a small panel to change it. The
 * panel sits beside the pill on a wide window, and comes up from the bottom on a
 * phone, where a thumb can reach it.
 */
import { useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type HostInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLayout } from "../lib/layout";
import { colors, font, MAX_WIDTH, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon } from "./ui";

const EDGE = space.md;

/**
 * @param label what the pill changes, such as "Accent"
 * @param value what's chosen now, in words
 * @param before a small picture in front of the value
 * @param onClose called when the panel closes, however that happens
 * @param children the panel. `close` closes it.
 */
export function PillMenu({
  label,
  value,
  before,
  width = 300,
  onOpen,
  onClose,
  children,
}: {
  label: string;
  value: string;
  before?: ReactNode;
  width?: number;
  onOpen?: () => void;
  onClose?: () => void;
  children: (close: () => void) => ReactNode;
}) {
  const pill = useRef<HostInstance>(null);
  const [at, setAt] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [height, setHeight] = useState(0);
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const sheet = layout === "app" || layout === "narrow";

  const close = () => {
    setAt(null);
    setHeight(0);
    onClose?.();
  };

  // Under the pill if it fits, above it if that fits, and otherwise as low as the window allows.
  const under = at ? at.y + at.height + space.xs : 0;
  const above = at ? at.y - height - space.xs : 0;
  const top = under + height <= window.height - EDGE ? under : above >= EDGE ? above : Math.max(EDGE, window.height - height - EDGE);
  const left = at ? Math.max(EDGE, at.x + at.width - width) : 0;

  return (
    <>
      <Pressable
        ref={pill}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        aria-expanded={at !== null}
        onPress={() => {
          onOpen?.();
          pill.current?.measureInWindow((x, y, w, h) => setAt({ x, y, width: w, height: h }));
        }}
        style={({ pressed }) => [s.pill, pressed && { opacity: 0.7 }]}
      >
        {before}
        <Text style={s.value} numberOfLines={1}>
          {value}
        </Text>
        <Icon name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>
      <Modal visible={at !== null} transparent animationType={sheet ? "slide" : "none"} onRequestClose={close} statusBarTranslucent>
        <KeyboardAvoidingView behavior={Platform.OS === "web" ? undefined : "padding"} style={{ flex: 1 }}>
          <Pressable style={[StyleSheet.absoluteFill, sheet && Platform.OS === "web" && { backgroundColor: colors.scrim }]} onPress={close} accessibilityRole="button" accessibilityLabel={`Close ${label.toLowerCase()}`} />
          <View
            onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
            style={[
              s.panel,
              sheet
                ? [s.sheet, { maxHeight: window.height * 0.88, paddingBottom: Math.max(insets.bottom, space.md) }]
                : // Hidden until its height is known, so it's never seen in the wrong place.
                  { position: "absolute", top, left, width, maxHeight: window.height - EDGE * 2, opacity: height ? 1 : 0 },
            ]}
          >
            {sheet ? (
              <View style={s.head}>
                <Text style={[font.heading, { flex: 1 }]} accessibilityRole="header">
                  {label}
                </Text>
                <Pressable accessibilityRole="button" onPress={close} style={({ pressed }) => [s.done, pressed && { opacity: 0.7 }]}>
                  <Text style={s.doneText}>Done</Text>
                </Pressable>
              </View>
            ) : null}
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.sm }} style={{ flexGrow: 0 }}>
              {children(close)}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

/** One line in a panel, with a tick when it's the one chosen. */
export function MenuItem({ label, hint, before, on, onPress, children }: { label: string; hint?: string; before?: ReactNode; on: boolean; onPress: () => void; /** Draws the name its own way. */ children?: ReactNode }) {
  const [over, setOver] = useState(false);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      aria-checked={on}
      onPress={onPress}
      onHoverIn={() => setOver(true)}
      onHoverOut={() => setOver(false)}
      style={({ pressed }) => [s.item, (over || pressed) && { backgroundColor: colors.cardRaised }]}
    >
      {before}
      <View style={{ flex: 1 }}>
        {children ?? <Text style={s.itemText}>{label}</Text>}
        {hint ? <Text style={font.small}>{hint}</Text> : null}
      </View>
      {on ? <Icon name="checkmark" size={18} color={colors.accent} /> : null}
    </Pressable>
  );
}

const s = themedStyles(() => ({
  pill: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  value: { flexShrink: 1, color: colors.text, fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
  panel: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: "hidden", boxShadow: "0px 8px 28px rgba(0, 0, 0, 0.35)" },
  sheet: { width: "100%", maxWidth: MAX_WIDTH, marginTop: "auto", alignSelf: "center", borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  head: { flexDirection: "row", alignItems: "center", paddingLeft: space.lg, paddingRight: space.sm, paddingTop: space.sm },
  done: { minHeight: 44, justifyContent: "center", paddingHorizontal: space.md },
  doneText: { color: colors.accent, fontSize: 16, fontWeight: "700" },
  item: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 48, paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.sm },
  itemText: { color: colors.text, fontSize: 15, fontWeight: "600" },
}));
