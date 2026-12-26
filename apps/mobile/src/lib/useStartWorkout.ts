import { useRouter } from "expo-router";
import { useStore } from "../store";
import { confirm } from "./platform";

/** Starts a workout (empty or from a routine) and opens it. Asks first if one is already going. */
export function useStartWorkout() {
  const router = useRouter();
  return (routineId?: string) => {
    const { active, startWorkout, discardWorkout } = useStore.getState();
    const go = () => {
      startWorkout(routineId);
      router.push("/workout");
    };
    if (!active) return go();
    confirm(
      "A workout is already going",
      `Discard "${active.name}" and start a new one?`,
      "Discard and start",
      () => {
        discardWorkout();
        go();
      },
    );
  };
}
