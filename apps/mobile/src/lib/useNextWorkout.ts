/** What Home's big button starts: the workout that's going, today's part of the plan, the suggested routine, or an empty one. */
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { useStore } from "../store";
import { dayTitle, todaysDay } from "./plan";
import { suggestToday } from "./today";
import { useStartPlanDay, useStartWorkout } from "./useStartWorkout";

export interface NextWorkout {
  /** In tall letters: "Push 1". */
  title: string;
  /** Why this one. */
  reason: string;
  button: string;
  go: () => void;
  /** Starts without a routine. Null when the button already does, or a workout is going. */
  empty: (() => void) | null;
}

export function useNextWorkout(): NextWorkout {
  const router = useRouter();
  const start = useStartWorkout();
  const startDay = useStartPlanDay();
  const active = useStore((st) => st.active);
  const plan = useStore((st) => st.plan);
  const routines = useStore((st) => st.routines);
  const workouts = useStore((st) => st.workouts);
  const injuries = useStore((st) => st.injuries);
  const today = useMemo(() => (plan ? todaysDay(plan, workouts) : null), [plan, workouts]);
  const idea = useMemo(() => (plan ? null : suggestToday(routines, workouts, injuries)), [plan, routines, workouts, injuries]);

  if (active) return { title: active.name, reason: "This workout is still going.", button: "Resume", go: () => router.push("/workout"), empty: null };
  const empty = () => start();
  if (plan && today && today.when !== "done") {
    return {
      title: dayTitle(today.day, plan),
      reason: today.when === "next" ? "Next in your plan." : "Today in your plan.",
      button: today.when === "next" ? "Start it today" : "Start workout",
      go: () => startDay(today.day.id),
      empty,
    };
  }
  if (idea) {
    return {
      title: idea.routine.name,
      reason: idea.doneToday ? "You've trained today. This one is next." : idea.reason,
      button: idea.doneToday ? "Start it anyway" : "Start workout",
      go: () => start(idea.routine.id, idea.leftOut.length > 0),
      empty,
    };
  }
  return { title: "Ready to lift", reason: today ? "Today's part of your plan is done." : "Start empty and add exercises as you go.", button: "Start workout", go: empty, empty: null };
}
