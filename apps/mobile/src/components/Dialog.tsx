/**
 * Inko's own pop-up for questions like "Discard workout?". It looks the same
 * on phones and on the web (the browser's confirm box looks out of place and
 * some embedded browsers don't show it at all).
 */
import { useEffect } from "react";
import { BackHandler, Platform, Pressable, StyleSheet, View } from "react-native";
import { create } from "zustand";
import { colors, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";

export type DialogButton = { label: string; tone?: "danger" | "primary" | "plain"; onPress?: () => void };
type Dialog = {
  title: string;
  message?: string;
  buttons: DialogButton[];
  /** Called when the pop-up is closed without choosing a button. */
  onClose?: () => void;
};

const useDialog = create<{ dialog: Dialog | null }>(() => ({ dialog: null }));

export function showDialog(dialog: Dialog): void {
  useDialog.setState({ dialog });
}

function close() {
  useDialog.setState({ dialog: null });
}

/** Tapping outside, the Android back button or Escape. */
function dismiss() {
  const { dialog } = useDialog.getState();
  close();
  dialog?.onClose?.();
}

export function DialogHost() {
  const dialog = useDialog((s) => s.dialog);

  useEffect(() => {
    if (!dialog) return;
    // Android back button, or Escape on the web, closes the pop-up.
    if (Platform.OS === "web") {
      const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss();
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    const sub = BackHandler.addEventListener("hardwareBackPress", () => (dismiss(), true));
    return () => sub.remove();
  }, [dialog]);

  if (!dialog) return null;
  const stacked = dialog.buttons.length > 2;

  return (
    <View style={s.scrim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel="Close" />
      <View style={s.card} accessibilityRole="alert">
        <Text style={s.title}>{dialog.title}</Text>
        {dialog.message ? <Text style={s.message}>{dialog.message}</Text> : null}
        <View style={[s.buttons, stacked && { flexDirection: "column-reverse" }]}>
          {dialog.buttons.map((b) => (
            <Pressable
              key={b.label}
              accessibilityRole="button"
              onPress={() => {
                close();
                b.onPress?.();
              }}
              style={({ pressed }) => [s.button, !stacked && { flex: 1 }, toneColors(b.tone).box, pressed && { opacity: 0.75 }]}
            >
              <Text style={[s.buttonText, { color: toneColors(b.tone).text }]}>{b.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const toneColors = (tone: DialogButton["tone"] = "plain") => ({
  plain: { box: { backgroundColor: colors.cardRaised }, text: colors.text },
  primary: { box: { backgroundColor: colors.accent }, text: colors.onAccent },
  danger: { box: { backgroundColor: colors.danger }, text: colors.onDanger },
})[tone];

const s = themedStyles(() => ({
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.scrim,
    alignItems: "center",
    justifyContent: "center",
    padding: space.xl,
    zIndex: 100,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.xl,
    gap: space.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  title: { fontSize: 19, fontWeight: "700", color: colors.text },
  message: { fontSize: 15, color: colors.textMuted, lineHeight: 21 },
  buttons: { flexDirection: "row", gap: space.sm, marginTop: space.md },
  button: { paddingVertical: 14, borderRadius: radius.pill, alignItems: "center" },
  buttonText: { fontSize: 15, fontWeight: "700" },
}));
