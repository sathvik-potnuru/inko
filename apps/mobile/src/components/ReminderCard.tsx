/** Reminders in Me: on or off, which days, what time, and the weekly goal. Only in the installed app. */
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState, Linking, Pressable, View } from "react-native";
import { askToNotify, mayNotify } from "../lib/notifications";
import { daysForGoal, EARLIEST, formatTime, LATEST, TIME_STEP, type Reminders } from "../lib/reminders";
import { useStore } from "../store";
import { colors, font, space, themedStyles } from "../theme";
import { PinCard } from "./PinBoard";
import { Text } from "./Text";
import { Button, Icon, Toggle } from "./ui";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function ReminderCard() {
  const reminders = useStore((s) => s.reminders);
  const weeklyGoal = useStore((s) => s.profile.weeklyGoal);
  /** The phone's own settings stop Inko from showing anything. */
  const [blocked, setBlocked] = useState(false);
  const [asking, setAsking] = useState(false);
  const { on, days, time, goal } = reminders;
  const change = (part: Partial<Reminders>) => useStore.setState((s) => ({ reminders: { ...s.reminders, ...part } }));

  // It can be changed in the phone's settings while Inko is open.
  const look = useCallback(() => void mayNotify().then((allowed) => setBlocked((was) => (allowed ? false : was || useStore.getState().reminders.on))), []);
  useFocusEffect(look);
  useEffect(() => {
    const opened = AppState.addEventListener("change", (state) => state === "active" && look());
    return () => opened.remove();
  }, [look]);

  const turn = async (next: boolean) => {
    if (asking) return;
    if (!next) {
      setBlocked(false);
      return change({ on: false });
    }
    setAsking(true);
    const allowed = await askToNotify().catch((e) => {
      console.warn("Couldn't ask to show notifications", e);
      return false;
    });
    setAsking(false);
    setBlocked(!allowed);
    // The first time, days that fit the weekly goal are chosen already.
    if (allowed) change({ on: true, days: days.length ? days : daysForGoal(weeklyGoal) });
  };

  return (
    <PinCard icon="notifications-outline" title="Reminders">
      <Toggle label="Remind me to train" on={on} disabled={asking} onChange={(next) => void turn(next)} />
      {blocked ? (
        <>
          <Text style={[font.small, { color: colors.danger }]} accessibilityRole="alert">
            Your phone doesn't let Inko show notifications. Allow them in its settings.
          </Text>
          <Button small label="Open phone settings" onPress={() => void Linking.openSettings()} />
        </>
      ) : null}
      {on ? (
        <>
          <View style={s.row}>
            {DAYS.map((name, day) => {
              const chosen = days.includes(day);
              return (
                <Pressable
                  key={name}
                  accessibilityRole="checkbox"
                  accessibilityLabel={name}
                  aria-checked={chosen}
                  hitSlop={4}
                  onPress={() => change({ days: chosen ? days.filter((d) => d !== day) : [...days, day].sort() })}
                  style={[s.day, chosen && { backgroundColor: colors.accent }]}
                >
                  <Text style={[s.letter, chosen && { color: colors.onAccent }]}>{name.charAt(0)}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={s.row}>
            <Step label="Earlier" icon="remove" disabled={time <= EARLIEST} onPress={() => change({ time: Math.max(EARLIEST, time - TIME_STEP) })} />
            <Text style={s.time} accessibilityLiveRegion="polite">
              {formatTime(time)}
            </Text>
            <Step label="Later" icon="add" disabled={time >= LATEST} onPress={() => change({ time: Math.min(LATEST, time + TIME_STEP) })} />
          </View>
          <Toggle label="Weekly goal" hint="On other days too, when you'd have to train every day left to reach it" on={goal} onChange={(next) => change({ goal: next })} />
          <Text style={font.small}>One a day at most, and none on a day you've trained. Your phone may show it a few minutes late.</Text>
        </>
      ) : null}
    </PinCard>
  );
}

function Step({ label, icon, disabled, onPress }: { label: string; icon: "add" | "remove"; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.step, disabled && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={20} color={colors.accent} />
    </Pressable>
  );
}

const s = themedStyles(() => ({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.cardRaised },
  letter: { color: colors.textMuted, fontSize: 15, fontWeight: "700" },
  time: { color: colors.text, fontSize: 28, lineHeight: 38, fontWeight: "800", fontVariant: ["tabular-nums"] },
  step: { width: 64, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
}));
