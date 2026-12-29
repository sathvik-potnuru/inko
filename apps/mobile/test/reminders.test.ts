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

const { DAYS_AHEAD, EARLIEST, formatTime, LATEST, NO_REMINDERS, parseReminders, planReminders } = await import("../src/lib/reminders");
const { askToNotify, startReminders } = await import("../src/lib/notifications");
const { useDemo } = await import("../src/lib/demoMode");
const { INITIAL, useStore } = await import("../src/store");

/** December 2026: the 28th is a Monday. */
const at = (day: number, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute);
const workout = (when: Date): Workout => ({ id: String(+when), name: "", routineId: null, startedAt: when.toISOString(), endedAt: when.toISOString(), notes: "", exercises: [] });
const asha = { ...INITIAL.profile, name: "Asha", weeklyGoal: 4 };
/** Only the weekly goal, plainly, at 6 PM. */
const plain = { on: true, days: [] as number[], time: 18 * 60, tone: "plain" as const };
/** And always on Monday, Wednesday and Friday. */
const mwf = { ...plain, days: [0, 2, 4] };
const person = { reminders: plain, profile: asha, workouts: [] as Workout[], active: null, language: null };
const days = (plan: { at: Date }[]) => plan.map((r) => r.at.getDate());

describe("when the goal is at risk", () => {
  it("reminds from the last day it can still be reached, and not before", () => {
    // Four workouts, so Thursday is the last day to begin.
    const plan = planReminders(person, at(28));
    expect(days(plan)).toEqual([31, 1, 2, 3, 7, 8, 9, 10]);
    expect(plan[0]).toMatchObject({ id: "reminder-2026-12-31", title: "Your weekly goal", body: "4 workouts left, and 4 days to do them." });
    expect(plan[1]!.body).toBe("This week's goal has slipped, but today still counts.");
    expect(plan.every((r) => r.at.getHours() === 18 && r.at.getMinutes() === 0)).toBe(true);
    expect(+plan.at(-1)!.at - +at(28)).toBeLessThan(DAYS_AHEAD * 86_400_000);
  });

  it("starts later with each workout", () => {
    const workouts = [workout(at(28)), workout(at(29)), workout(at(30))];
    expect(planReminders({ ...person, workouts }, at(30, 13))[0]).toMatchObject({ id: "reminder-2027-01-03", body: "1 workout left. Today is the last day." });
  });

  it("is quiet for the rest of the week once the goal is reached", () => {
    const workouts = [28, 29, 30, 31].map((d) => workout(at(d)));
    expect(days(planReminders({ ...person, workouts }, at(31, 13)))[0]).toBe(7);
  });

  it("never comes on a day that's logged, or after its time", () => {
    expect(days(planReminders({ ...person, workouts: [workout(at(31, 7))] }, at(31, 8)))).not.toContain(31);
    expect(days(planReminders(person, at(31, 18, 1)))[0]).toBe(1);
  });

  it("doesn't come during a workout", () => {
    expect(days(planReminders({ ...person, active: { ...workout(at(31, 17, 50)), endedAt: null } }, at(31, 17, 55)))).not.toContain(31);
  });

  it("counts a workout after midnight for the day before, like the rest of Inko", () => {
    // Thursday 1 AM is still Wednesday's training day, so three are left for the four days from Thursday.
    const plan = planReminders({ ...person, workouts: [workout(at(31, 1))] }, at(31, 2));
    expect(plan[0]).toMatchObject({ id: "reminder-2027-01-01", body: "3 workouts left, and 3 days to do them." });
  });

  it("is off until it's turned on, and before someone has a name", () => {
    expect(NO_REMINDERS.on).toBe(false);
    expect(planReminders({ ...person, reminders: { ...plain, on: false } }, at(28))).toEqual([]);
    expect(planReminders({ ...person, profile: { ...asha, name: "" } }, at(28))).toEqual([]);
  });
});

describe("the tone", () => {
  const titles = (plan: { title: string }[]) => plan.map((r) => r.title);
  const playful = { ...person, reminders: { ...plain, tone: "playful" as const } };
  const [first, second, last] = ["The dumbbells asked about you", "The barbell stopped asking. It's sulking", "Your gym shoes reported you missing"];

  it("gets cheekier each day it's put off, up to a limit, and starts again next week", () => {
    expect(titles(planReminders(playful, at(28)))).toEqual([first, second, last, last, first, second, last, last]);
  });

  it("starts again after a workout", () => {
    // Trained on Friday after missing Thursday, so Saturday isn't the third day in a row.
    const plan = planReminders({ ...playful, workouts: [workout(at(1 + 31))] }, at(1 + 31, 13));
    expect(plan[0]).toMatchObject({ id: "reminder-2027-01-02", title: first });
  });

  it("is the same day, time and facts when it's plain", () => {
    const facts = (plan: { id: string; body: string }[]) => plan.map((r) => [r.id, r.body]);
    expect(facts(planReminders(person, at(28)))).toEqual(facts(planReminders(playful, at(28))));
  });

  it("is in the chosen language", () => {
    expect(planReminders({ ...playful, language: "hi" }, at(28))[0]).toMatchObject({ title: "Dumbbells ने पूछा: आज मिल रहे हैं?", body: "4 workout बाकी हैं, और 4 दिन बचे हैं।" });
  });
});

describe("fixed days", () => {
  const fixed = { ...person, reminders: mwf };

  it("remind also when the goal is safe, with how the week is going", () => {
    const plan = planReminders({ ...fixed, workouts: [workout(at(28, 7))] }, at(28, 8));
    expect(plan[0]).toMatchObject({ id: "reminder-2026-12-30", title: "Time to train", body: "1 of 4 days done this week." });
    expect(planReminders(fixed, at(28))[0]).toMatchObject({ id: "reminder-2026-12-28", body: "Your goal this week: 4 days." });
  });

  it("never make two on one day", () => {
    const plan = planReminders(fixed, at(28));
    expect(new Set(plan.map((r) => r.id)).size).toBe(plan.length);
    // Friday is fixed and at risk. The goal is the more useful thing to say.
    expect(plan.find((r) => r.id === "reminder-2027-01-01")!.title).toBe("Your weekly goal");
  });
});

describe("the settings", () => {
  it("can't be between 9 PM and 9 AM, also when an older choice was", () => {
    expect(EARLIEST).toBe(9 * 60);
    expect(LATEST).toBeLessThan(21 * 60);
    for (const time of [0, 300, 8 * 60 + 59, 21 * 60, 1410]) expect(parseReminders(JSON.stringify({ ...plain, time })).time).toBe(18 * 60);
  });

  it.each([[540, "9:00 AM"], [720, "12:00 PM"], [1110, "6:30 PM"], [1230, "8:30 PM"]])("show %i minutes as %s", (minutes, shown) => {
    expect(formatTime(minutes)).toBe(shown);
  });

  it("survive being saved, and ignore anything broken", () => {
    expect(parseReminders(JSON.stringify(mwf))).toEqual(mwf);
    expect(parseReminders(undefined)).toEqual(NO_REMINDERS);
    expect(parseReminders("{")).toEqual(NO_REMINDERS);
    expect(parseReminders('{"on":true,"days":[9,2,"x"],"time":60}')).toEqual({ on: true, days: [2], time: 1080, tone: "playful" });
  });
});

describe("the phone", () => {
  const ids = () => [...phone.set.keys()].map((id) => Number(id.slice(-2))).sort((a, b) => a - b);
  /** Mondays and Wednesdays, and a goal of 1, which is only at risk on Sundays. */
  const mw = { ...plain, days: [0, 2] };
  const settle = () => new Promise((r) => setTimeout(r, 5));

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: at(28) });
    phone.set.clear();
    phone.broken = false;
    useDemo.setState({ on: false });
    useStore.setState({ ...INITIAL, profile: { ...asha, weeklyGoal: 1 }, reminders: mw });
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
    expect(ids()).toEqual([3, 4, 6, 10, 28, 30]);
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
    useStore.setState({ reminders: { ...mw, on: false } });
    await settle();
    expect(ids()).toEqual([]);
    useStore.setState({ reminders: mw });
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
    expect(ids()).toEqual([4, 6, 10, 11, 13, 17]);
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
    useStore.setState({ reminders: { ...mw, days: [5] } });
    await settle();
    expect(warn).toHaveBeenCalled();
    phone.broken = false;
    phone.opened.at(-1)!("active");
    await settle();
    expect(ids()).toEqual([2, 3, 9, 10]);
    warn.mockRestore();
  });

  it("makes the channel before asking, or Android 13 shows no question", async () => {
    phone.channelFirst = [];
    expect(await askToNotify()).toBe(true);
    expect(phone.channelFirst).toEqual(["channel", "question"]);
  });
});
