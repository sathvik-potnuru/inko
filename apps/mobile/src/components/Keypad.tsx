/**
 * Inko's number keypad. Tapping a weight, reps or time box opens it at the
 * bottom of the screen instead of the phone keyboard: digits, a step up or
 * down (2.5 kg, 1 rep), and Next to move on to the next box.
 *
 * Any screen opens it with `openKeypad()`. On web, the computer keyboard
 * works too.
 */
import { useEffect } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";
import { formatNumber } from "../lib/format";
import { useLayout } from "../lib/layout";
import { buzz } from "../lib/platform";
import { colors, font, plate, radius, space, themedStyles } from "../theme";
import { Icon } from "./ui";

export interface KeypadTarget {
  /** Identifies the box being edited, so it can be highlighted. */
  key: string;
  /** "Flat barbell bench" */
  title: string;
  /** "Set 2 · kg" */
  label: string;
  value: number | null;
  /** Shown in grey when empty, and used as the start for the step buttons. */
  placeholder: number | null;
  decimal: boolean;
  step: number;
  /** The largest number allowed. A key that would go past it does nothing. */
  max: number;
  /** "Next" or "Done" on the big button. */
  nextLabel: string;
  onChange(value: number | null): void;
  /** Moves to the next box. Closes the keypad when missing. */
  onNext?(): void;
}

interface KeypadState {
  target: KeypadTarget | null;
  text: string;
  /** True until the first key press, which then replaces the old number. */
  fresh: boolean;
  /** True after a key was refused, so the keypad can say why. */
  tooBig: boolean;
}

const useKeypadStore = create<KeypadState>(() => ({ target: null, text: "", fresh: true, tooBig: false }));

export function openKeypad(target: KeypadTarget) {
  useKeypadStore.setState({ target, text: target.value === null ? "" : formatNumber(target.value), fresh: true, tooBig: false });
}

export function closeKeypad() {
  useKeypadStore.setState({ target: null });
}

/** True while the box with this key is being edited. */
export function useKeypadEditing(key: string): boolean {
  return useKeypadStore((s) => s.target?.key === key);
}

export function useKeypadOpen(): boolean {
  return useKeypadStore((s) => s.target !== null);
}

/** Height of the keypad, so screens can leave room for it. */
export const KEYPAD_HEIGHT = 330;

const MAX_LENGTH = 6;

function parse(text: string): number | null {
  if (text === "" || text === ".") return null;
  const n = Number(text);
  return Number.isNaN(n) ? null : n;
}

function press(key: string) {
  const { target, text, fresh } = useKeypadStore.getState();
  if (!target) return;
  let next = fresh ? "" : text;

  if (key === "back") next = fresh ? "" : text.slice(0, -1);
  else if (key === ".") {
    if (!target.decimal || next.includes(".")) return;
    next = next === "" ? "0." : `${next}.`;
  } else {
    if (next.length >= MAX_LENGTH) return;
    const decimals = next.split(".")[1];
    if (decimals !== undefined && decimals.length >= 2) return;
    next = next === "0" ? key : next + key;
  }
  const value = parse(next);
  // Deleting is always allowed, so an old number that is too big can be fixed.
  if (key !== "back" && value !== null && value > target.max) {
    useKeypadStore.setState({ tooBig: true });
    buzz("warning");
    return;
  }
  useKeypadStore.setState({ text: next, fresh: false, tooBig: false });
  target.onChange(value);
}

function stepBy(direction: 1 | -1) {
  const { target, text } = useKeypadStore.getState();
  if (!target) return;
  const base = parse(text) ?? target.placeholder ?? 0;
  const value = Math.min(target.max, Math.max(0, Math.round((base + direction * target.step) * 100) / 100));
  useKeypadStore.setState({ text: formatNumber(value), fresh: true, tooBig: false });
  target.onChange(value);
  buzz("tap");
}

function next() {
  const target = useKeypadStore.getState().target;
  if (target?.onNext) target.onNext();
  else closeKeypad();
}

export function Keypad() {
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { target, text, tooBig } = useKeypadStore();

  // On web, typing on the computer keyboard works as well.
  useEffect(() => {
    if (Platform.OS !== "web" || !target) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "." || e.key === ",") press(".");
      else if (e.key === "Backspace") press("back");
      else if (e.key === "Enter" || e.key === "Tab") next();
      else if (e.key === "Escape") closeKeypad();
      else if (e.key === "ArrowUp") stepBy(1);
      else if (e.key === "ArrowDown") stepBy(-1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    // First in line, or Enter would also press the box that opened the keypad.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [target]);

  if (!target) return null;
  const stepText = formatNumber(target.step);
  const showPlaceholder = text === "" && target.placeholder !== null;

  const Key = ({ k, label, wide }: { k: string; label?: string; wide?: boolean }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={k === "back" ? "Delete" : (label ?? k)}
      onPress={() => {
        buzz("tap");
        press(k);
      }}
      disabled={k === "." && !target.decimal}
      style={({ pressed }) => [s.key, wide && { flex: 2 }, pressed && s.keyPressed, k === "." && !target.decimal && { opacity: 0.25 }]}
    >
      {k === "back" ? <Icon name="backspace-outline" size={22} /> : <Text style={s.keyText}>{label ?? k}</Text>}
    </Pressable>
  );

  return (
    <View style={[s.sheet, { paddingBottom: insets.bottom + space.sm }, (layout === "medium" || layout === "wide") && s.floating]}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={font.small} numberOfLines={1}>
            {target.title}
          </Text>
          <Text style={[font.body, { fontWeight: "600" }, tooBig && { color: colors.danger }]}>
            {tooBig ? `${target.max} is the most you can enter` : target.label}
          </Text>
        </View>
        <Text style={[s.value, showPlaceholder && { color: colors.textFaint }]}>
          {showPlaceholder ? formatNumber(target.placeholder!) : text || "0"}
        </Text>
        <Pressable accessibilityLabel="Close keypad" onPress={closeKeypad} hitSlop={10} style={s.close}>
          <Icon name="chevron-down" size={22} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={s.grid}>
        <View style={s.digits}>
          {[
            ["1", "2", "3"],
            ["4", "5", "6"],
            ["7", "8", "9"],
            [".", "0", "back"],
          ].map((row, i) => (
            <View key={i} style={s.row}>
              {row.map((k) => (
                <Key key={k} k={k} />
              ))}
            </View>
          ))}
        </View>
        <View style={s.side}>
          <Pressable accessibilityLabel={`Add ${stepText}`} onPress={() => stepBy(1)} style={({ pressed }) => [s.stepKey, pressed && s.keyPressed]}>
            <Text style={s.stepText}>+{stepText}</Text>
          </Pressable>
          <Pressable accessibilityLabel={`Take away ${stepText}`} onPress={() => stepBy(-1)} style={({ pressed }) => [s.stepKey, pressed && s.keyPressed]}>
            <Text style={s.stepText}>−{stepText}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={next} style={({ pressed }) => [s.nextKey, pressed && { opacity: 0.8 }]}>
            <Text style={s.nextText}>{target.nextLabel}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    paddingTop: space.md,
  },
  /** On a wide window it's a small card in the corner. */
  floating: { left: "auto", right: space.xl, bottom: space.xl, width: 380, borderRadius: radius.lg, borderWidth: 1, paddingBottom: space.md },
  head: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.xs, marginBottom: space.md },
  value: { ...plate, fontSize: 44, lineHeight: 46, color: colors.accent, fontVariant: ["tabular-nums"] },
  close: { padding: 4 },
  grid: { flexDirection: "row", gap: space.sm },
  digits: { flex: 3, gap: space.sm },
  row: { flexDirection: "row", gap: space.sm },
  side: { flex: 1, gap: space.sm },
  key: {
    flex: 1,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  keyPressed: { backgroundColor: colors.border },
  keyText: { ...plate, fontSize: 32, lineHeight: 36, color: colors.text },
  stepKey: { height: 52, borderRadius: radius.md, backgroundColor: colors.cardRaised, alignItems: "center", justifyContent: "center" },
  stepText: { fontSize: 16, fontWeight: "700", color: colors.accent },
  nextKey: { flex: 1, borderRadius: radius.md, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  nextText: { fontSize: 16, fontWeight: "800", color: colors.onAccent },
}));
