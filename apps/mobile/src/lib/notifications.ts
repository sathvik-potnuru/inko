/** Hands the reminders to the phone, which shows them by itself, also when Inko is closed. The website has notifications.web.ts. */
import * as Notifications from "expo-notifications";
import { AppState, Platform } from "react-native";
import { useStore } from "../store";
import { isDemo } from "./demoMode";
import { planReminders, type PlannedReminder } from "./reminders";

export const canRemind = true;

/** People can turn this kind off in Android's settings. */
const CHANNEL = "reminders";

/**
 * Asks to show notifications, if the phone hasn't been asked yet.
 *
 * @returns false if the person said no, now or before
 */
export async function askToNotify(): Promise<boolean> {
  // Android 13 and newer only show their question once there is a channel.
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: "Workout reminders", importance: Notifications.AndroidImportance.DEFAULT })
      // Expo Go can't make one. The question still comes, and the reminders go in its general channel.
      .catch((e) => console.warn("Couldn't make the channel for reminders", e));
  }
  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
}

/** Whether the phone would show a reminder now. The person can change it in the phone's settings at any time. */
export const mayNotify = async (): Promise<boolean> => (await Notifications.getPermissionsAsync()).granted;

let last = "";
let chain: Promise<void> = Promise.resolve();

/** Replaces what the phone will show. The new ones go in first, so stopping halfway never leaves it empty. */
async function schedule(plan: PlannedReminder[]): Promise<void> {
  for (const { id, at, title, body } of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
  const wanted = new Set(plan.map((r) => r.id));
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (!wanted.has(identifier)) await Notifications.cancelScheduledNotificationAsync(identifier);
  }
}

function plan(): void {
  // The demo's person is made up. The real person's reminders stay as they are.
  if (isDemo()) return;
  const next = planReminders(useStore.getState());
  const key = JSON.stringify(next);
  if (key === last) return;
  last = key;
  chain = chain
    .then(() => schedule(next))
    .catch((e) => {
      last = ""; // Try again at the next change.
      console.warn("Couldn't set the reminders", e);
    });
}

/**
 * Keeps the reminders right: now, whenever something they depend on changes, and
 * each time Inko is opened, so they always reach two weeks ahead.
 *
 * @returns stops it
 */
export function startReminders(): () => void {
  // While Inko is open, a reminder is shown without a sound: Inko may be listening or talking.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  plan();
  const unsubscribe = useStore.subscribe((s, before) => {
    const same =
      s.reminders === before.reminders &&
      s.workouts === before.workouts &&
      s.active?.id === before.active?.id &&
      s.profile === before.profile &&
      s.language === before.language;
    if (!same) plan();
  });
  const opened = AppState.addEventListener("change", (state) => {
    if (state === "active") plan();
  });
  return () => {
    unsubscribe();
    opened.remove();
  };
}
