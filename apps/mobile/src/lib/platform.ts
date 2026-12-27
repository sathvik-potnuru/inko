/** Things that work differently on phones and on the web. */
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";
import { showDialog } from "../components/Dialog";

/** Asks before doing something that can't be undone. */
export function confirm(
  title: string,
  message: string,
  okLabel: string,
  onOk: () => void,
  options: { cancelLabel?: string; tone?: "danger" | "primary" } = {},
): void {
  showDialog({
    title,
    message,
    buttons: [
      { label: options.cancelLabel ?? "Cancel" },
      { label: okLabel, tone: options.tone ?? "danger", onPress: onOk },
    ],
  });
}

export function notify(title: string, message: string): void {
  showDialog({ title, message, buttons: [{ label: "OK", tone: "primary" }] });
}

/** A short buzz on phones. Does nothing on web. */
export function buzz(kind: "tap" | "success" | "warning" = "tap"): void {
  if (Platform.OS === "web") return;
  const run =
    kind === "tap"
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : Haptics.notificationAsync(
          kind === "success" ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
        );
  run.catch(() => {});
}

/** The current time, updated every `ms`. For timers on screen. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Whether the phone asks for less motion. Null until it has answered. */
export function useReducedMotion(): boolean | null {
  const [calm, setCalm] = useState<boolean | null>(null);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setCalm, () => setCalm(false));
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setCalm);
    return () => sub.remove();
  }, []);
  return calm;
}
