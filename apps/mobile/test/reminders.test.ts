/** Which reminders are sent and when, and that the phone's own list always matches. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Workout } from "../src/lib/types";

const phone = vi.hoisted(() => ({
  /** What the phone will show: id and title. */
  set: new Map<string, { title: string; date: Date; channelId: string }>(),
  broken: false,
  allowed: true,
  channelFirst: [] as string[],
  opened: [] as ((state: string) => void)[],
}));
vi.mock("../src/lib/id", () => ({ newId: () => crypto.randomUUID() }));
vi.mock("react-native", () => ({
  Platform: { OS: "android" },
  AppState: { addEventListener: (_: string, listener: (state: string) => void) => (phone.opened.push(listener), { remove() {} }) },
}));
vi.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DATE: "date" },
  setNotificationHandler: () => {},
  setNotificationChannelAsync: async () => void phone.channelFirst.push("channel"),
  requestPermissionsAsync: async () => (phone.channelFirst.push("question"), { granted: phone.allowed }),
  scheduleNotificationAsync: async ({ identifier, content, trigger }: any) => {
    if (phone.broken) throw new Error("full");
    phone.set.set(identifier, { title: content.title, date: trigger.date, channelId: trigger.channelId });
  },
  getAllScheduledNotificationsAsync: async () => [...phone.set.keys()].map((identifier) => ({ identifier })),
  cancelScheduledNotificationAsync: async (id: string) => void phone.set.delete(id),
}));

const { DAYS_AHEAD, daysForGoal, formatTime, NO_REMINDERS, parseReminders, planReminders } = await import("../src/lib/reminders");
const { askToNotify, startReminders } = await import("../src/lib/notifications");
const { useDemo } = await import("../src/lib/demoMode");
const { INITIAL, useStore } = await import("../src/store");

/** December 2026: the 28th is a Monday. */
const at = (day: number, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute);
const workout = (when: Date): Workout => ({ id: String(+when), name: "", routineId: null, startedAt: when.toISOString(), endedAt: when.toISOString(), notes: "", exercises: [] });
const asha = { ...INITIAL.profile, name: "Asha", weeklyGoal: 4 };
/** Monday, Wednesday and Friday at 6 PM. */
const mwf = { on: true, days: [0, 2, 4], time: 18 * 60, goal: false };
const person = { reminders: mwf, profile: asha, workouts: [] as Workout[], active: null, language: null };
const days = (plan: { at: Date }[]) => plan.map((r) => r.at.getDate());

describe("which reminders", () => {
  it("come on the chosen days, at the chosen time, for two weeks", () => {
    const plan = planReminders(person, at(28));
    expect(days(plan)).toEqual([28, 30, 1, 4, 6, 8]);
    expect(plan.every((r) => r.at.getHours() === 18 && r.at.getMinutes() === 0)).toBe(true);
    expect(plan[0]).toMatchObject({ id: "reminder-2026-12-28", title: "Time to train", body: "Your goal this week: 4 days." });
    expect(+plan.at(-1)!.at - +at(28)).toBeLessThan(DAYS_AHEAD * 86_400_000);
  });

  it("don't come today once the time has passed, or once today is trained", () => {
    expect(days(planReminders(person, at(28, 18, 1)))[0]).toBe(30);
    expect(days(planReminders({ ...person, workouts: [workout(at(28, 7))] }, at(28, 8)))[0]).toBe(30);
  });

  it("don't come during a workout", () => {
    expect(days(planReminders({ ...person, active: { ...workout(at(28, 17, 50)), endedAt: null } }, at(28, 17, 55)))[0]).toBe(30);
  });

  it("count a workout after midnight for the day before, like the rest of Inko", () => {
    // Tuesday 1 AM is still Monday's training day, so Wednesday's reminder stays and counts one day.
    const [next] = planReminders({ ...person, workouts: [workout(at(29, 1))] }, at(29, 2));
    expect(next).toMatchObject({ id: "reminder-2026-12-30", body: "1 of 4 days done this week." });
  });

  it("start counting again in the next week", () => {
    const plan = planReminders({ ...person, workouts: [workout(at(28, 7))] }, at(28, 8));
    expect(plan.map((r) => r.body)).toEqual([
      "1 of 4 days done this week.",
      "1 of 4 days done this week.",
      "Your goal this week: 4 days.",
      "Your goal this week: 4 days.",
      "Your goal this week: 4 days.",
    ]);
  });

  it("are none when they're off, or before someone has a name", () => {
    expect(planReminders({ ...person, reminders: { ...mwf, on: false } }, at(28))).toEqual([]);
    expect(planReminders({ ...person, profile: { ...asha, name: "" } }, at(28))).toEqual([]);
  });

  it("are in the chosen language", () => {
    expect(planReminders({ ...person, language: "hi" }, at(28))[0]).toMatchObject({ title: "Workout का समय हो गया", body: "इस हफ़्ते का goal: 4 दिन।" });
  });
});

describe("the weekly goal", () => {
  const onlyGoal = { ...person, reminders: { ...mwf, days: [], goal: true } };

  it("comes once a week, on the last day it can still be reached", () => {
    // Four workouts, so Thursday is the last day to begin.
    const plan = planReminders(onlyGoal, at(28));
    expect(days(plan)).toEqual([31, 7]);
    expect(plan[0]).toMatchObject({ title: "Your weekly goal", body: "4 workouts left, and 4 days to do them." });
  });

  it("moves later with each workout", () => {
    const workouts = [workout(at(28)), workout(at(29)), workout(at(30))];
    expect(planReminders({ ...onlyGoal, workouts }, at(30, 13))[0]).toMatchObject({ id: "reminder-2027-01-03", body: "1 workout left. Today is the last day." });
  });

  it("doesn't come when the goal is reached, or can't be any more", () => {
    const workouts = [28, 29, 30, 31].map((d) => workout(at(d)));
    expect(days(planReminders({ ...onlyGoal, workouts }, at(31, 13)))).toEqual([7]);
    expect(days(planReminders(onlyGoal, at(31, 19)))).toEqual([7]);
  });

  it("never adds a second reminder to a chosen day", () => {
    const plan = planReminders({ ...person, reminders: { ...mwf, days: [3], goal: true } }, at(28));
    expect(plan.map((r) => [r.at.getDate(), r.title])).toEqual([[31, "Time to train"], [7, "Time to train"]]);
  });
});

describe("the settings", () => {
  it("fit the weekly goal before anyone chooses", () => {
    for (let goal = 1; goal <= 7; goal++) expect(new Set(daysForGoal(goal)).size).toBe(goal);
  });

  it.each([[300, "5:00 AM"], [720, "12:00 PM"], [1110, "6:30 PM"], [1410, "11:30 PM"]])("show %i minutes as %s", (minutes, shown) => {
    expect(formatTime(minutes)).toBe(shown);
  });

  it("survive being saved, and ignore anything broken", () => {
    expect(parseReminders(JSON.stringify(mwf))).toEqual(mwf);
    expect(parseReminders(undefined)).toEqual(NO_REMINDERS);
    expect(parseReminders("{")).toEqual(NO_REMINDERS);
    expect(parseReminders('{"on":true,"days":[9,2,"x"],"time":60}')).toEqual({ on: true, days: [2], time: 1080, goal: true });
  });
});

describe("the phone", () => {
  const ids = () => [...phone.set.keys()].map((id) => Number(id.slice(-2))).sort((a, b) => a - b);
  const settle = () => new Promise((r) => setTimeout(r, 5));

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: at(28) });
    phone.set.clear();
    phone.broken = false;
    useDemo.setState({ on: false });
    useStore.setState({ ...INITIAL, profile: asha, reminders: mwf });
    const stop = startReminders();
    await settle();
    return () => {
      // Forgets what was sent, so the next test starts from nothing.
      useStore.setState({ ...INITIAL });
      stop();
      vi.useRealTimers();
    };
  });

  it("is told about every reminder, in a channel the person can turn off", () => {
    expect(ids()).toEqual([1, 4, 6, 8, 28, 30]);
    expect([...phone.set.values()].every((r) => r.channelId === "reminders")).toBe(true);
  });

  it("drops today's when a workout begins, and gets it back if it's discarded", async () => {
    useStore.setState({ active: { ...workout(at(28)), endedAt: null } });
    await settle();
    expect(ids()).not.toContain(28);
    useStore.setState({ active: null });
    await settle();
    expect(ids()).toContain(28);
  });

  it("drops all of them when they're turned off, or when the person logs out", async () => {
    useStore.setState({ reminders: { ...mwf, on: false } });
    await settle();
    expect(ids()).toEqual([]);
    useStore.setState({ reminders: mwf });
    await settle();
    expect(ids()).toHaveLength(6);
    useStore.setState({ ...INITIAL });
    await settle();
    expect(ids()).toEqual([]);
  });

  it("reaches two weeks ahead again each time Inko is opened", async () => {
    vi.setSystemTime(at(28 + 7));
    phone.opened.at(-1)!("active");
    await settle();
    expect(ids()).toEqual([4, 6, 8, 11, 13, 15]);
  });

  it("keeps the real person's reminders while someone tries the demo", async () => {
    const before = ids();
    useDemo.setState({ on: true });
    useStore.setState({ profile: { ...asha, name: "Arjun", weeklyGoal: 3 }, workouts: [workout(at(28))], reminders: NO_REMINDERS });
    await settle();
    expect(ids()).toEqual(before);
  });

  it("tries again after the phone refused", async () => {
    phone.broken = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    useStore.setState({ reminders: { ...mwf, days: [5] } });
    await settle();
    expect(warn).toHaveBeenCalled();
    phone.broken = false;
    phone.opened.at(-1)!("active");
    await settle();
    expect(ids()).toEqual([2, 9]);
    warn.mockRestore();
  });

  it("makes the channel before asking, or Android 13 shows no question", async () => {
    phone.channelFirst = [];
    expect(await askToNotify()).toBe(true);
    expect(phone.channelFirst).toEqual(["channel", "question"]);
  });
});
