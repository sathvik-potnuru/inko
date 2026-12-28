import { showDialog } from "./Dialog";

/** Asks what to do with workouts a guest logged here before signing in. */
export function askAboutPhoneWorkouts(count: number): Promise<"add" | "drop" | "cancel"> {
  return new Promise((resolve) =>
    showDialog({
      title: "Add this phone's workouts?",
      message: `There ${count === 1 ? "is 1 workout" : `are ${count} workouts`} on this phone from before you signed in. If you don't add ${count === 1 ? "it" : "them"}, ${count === 1 ? "it" : "they"} will be removed from this phone.`,
      onClose: () => resolve("cancel"),
      buttons: [
        { label: "Cancel", onPress: () => resolve("cancel") },
        { label: "Don't add", onPress: () => resolve("drop") },
        { label: "Add to my account", tone: "primary", onPress: () => resolve("add") },
      ],
    }),
  );
}
