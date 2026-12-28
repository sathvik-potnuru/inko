import { useRouter } from "expo-router";
import { showDialog } from "../components/Dialog";
import { useStore } from "../store";
import { confirm } from "./platform";
import { unlockSpeaker } from "./speak";

type Listen = "once" | "hands_free";
interface Start {
  routineId?: string;
  /** A day of the plan read from a photo or PDF. */
  planDayId?: string;
  /** Opens it already listening. */
  listen?: Listen;
  /** Set when the routine's exercises that load an injury are left out. */
  skipInjured?: "1";
}

/** Starts the workout and opens it, or opens the one that's already going. */
export function useOpenWorkout() {
  const router = useRouter();
  return ({ routineId, planDayId, listen, skipInjured, replace }: Start & { /** Takes the place of this page. */ replace?: boolean }) => {
    unlockSpeaker(); // Hands-free may start by itself, and browsers allow sound only after a tap.
    const { active, startWorkout, startPlanDay } = useStore.getState();
    if (planDayId) startPlanDay(planDayId);
    else if (!active) startWorkout(routineId, skipInjured === "1");
    const to = { pathname: "/workout", params: listen ? { listen } : {} } as const;
    if (replace) router.replace(to);
    else router.push(to);
  };
}

/** Asks "Did you warm up?" and then starts, or shows the warm-up first. */
function useAskWarmup() {
  const router = useRouter();
  const open = useOpenWorkout();
  return (start: Start) =>
    showDialog({
      title: "Did you warm up?",
      message: "A few easy minutes get your joints and muscles ready for the weights.",
      buttons: [
        { label: "Show me how", onPress: () => router.push({ pathname: "/warmup", params: { ...start } }) },
        { label: "Yes, start", tone: "primary", onPress: () => open(start) },
      ],
    });
}

/** Starts a workout (empty or from a routine) and opens it. Asks first if one is already going. */
export function useStartWorkout() {
  const ask = useAskWarmup();
  return (routineId?: string, skip = false) => {
    const start: Start = { routineId, ...(skip && { skipInjured: "1" }) };
    const { active, discardWorkout } = useStore.getState();
    if (!active) return ask(start);
    confirm("A workout is already going", `Discard "${active.name}" and start a new one?`, "Discard and start", () => {
      discardWorkout();
      ask(start);
    });
  };
}

/** Starts a day of the plan. With a workout already going, it offers to add the day's goals to it. */
export function useStartPlanDay() {
  const ask = useAskWarmup();
  const open = useOpenWorkout();
  return (planDayId: string) => {
    const { active, plan } = useStore.getState();
    if (!active) return ask({ planDayId });
    if (plan?.days.some((d) => d.id === planDayId && d.workoutId === active.id)) return open({});
    showDialog({
      title: "A workout is already going",
      message: `Add these goals to "${active.name}"? What you logged stays.`,
      buttons: [{ label: "Cancel" }, { label: "Add goals", tone: "primary", onPress: () => open({ planDayId }) }],
    });
  };
}

/**
 * Opens the workout already listening, for one set or hands-free. Starts an empty
 * workout if none is going. The mic button doesn't ask about warming up: the
 * person is about to say a set.
 */
export function useSpeakSet() {
  const ask = useAskWarmup();
  const open = useOpenWorkout();
  return (listen: Listen) => {
    if (listen === "once" || useStore.getState().active) open({ listen });
    else ask({ listen });
  };
}
