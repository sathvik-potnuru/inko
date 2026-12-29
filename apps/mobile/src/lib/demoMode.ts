/**
 * Whether this is the demo: Inko with made-up workouts, open to anyone before
 * they sign in. Real and demo never mix. In the demo nothing is saved on the
 * device, nothing is uploaded, and voice has its own guest login.
 *
 * This file only knows which mode it is and where the guide is, so saving, syncing
 * and the login can all ask it without needing each other. Entering and leaving
 * are in demo.ts.
 */
import { create } from "zustand";
import { stepAfter, type StepId, type VoiceState } from "./guide";

/** The tip on screen: the question at the start, a step, the end, or none. */
export type Showing = "hello" | StepId | "end" | null;

interface DemoState {
  on: boolean;
  /** Steps the person has really done. */
  done: StepId[];
  /** Steps they chose to skip. They can still pick them from the list. */
  skipped: StepId[];
  showing: Showing;
  /** The step showing was just done, so its tip says so and waits for Next. */
  praise: boolean;
  /** They chose typing over talking. It stays for the steps after it. */
  touch: boolean;
  /** Whether the list of all steps is open. */
  list: boolean;
  mic: VoiceState;
}

/** The guide as it is when the demo opens. */
export const GUIDE_START = { done: [], skipped: [], showing: "hello", praise: false, touch: false, list: false, mic: "idle" } satisfies Omit<DemoState, "on">;

export const useDemo = create<DemoState>(() => ({ on: false, ...GUIDE_START, showing: null }));

export const isDemo = (): boolean => useDemo.getState().on;

/** Ticks steps of the guide. Does nothing outside the demo, so any screen can call it. */
export function markSteps(steps: readonly StepId[]): void {
  const { on, done, skipped, showing, praise } = useDemo.getState();
  if (!on || steps.length === 0) return;
  const next: Partial<DemoState> = {};
  if (steps.some((s) => !done.includes(s))) {
    next.done = [...new Set([...done, ...steps])];
    next.skipped = skipped.filter((s) => !steps.includes(s));
  }
  if (showing && showing !== "hello" && showing !== "end") {
    // Someone who goes on without tapping Next has the tip follow them.
    const following = praise ? stepAfter(showing, [...done, ...skipped]) : showing;
    // Finishing ends the steps that need a workout, whichever one was showing.
    const now = steps.includes("finish") ? "finish" : following && steps.includes(following) ? following : null;
    if (now) Object.assign(next, { showing: now, praise: true });
  }
  if (Object.keys(next).length > 0) useDemo.setState(next);
}

/** Shows a step's tip, also when it was done before. */
export const showStep = (id: StepId): void => useDemo.setState({ showing: id, praise: false, list: false });

/** Goes to the next open step, or to the end when there is none. */
export function nextTip(): void {
  const { showing, done, skipped } = useDemo.getState();
  const from = showing === "hello" || showing === "end" ? null : showing;
  useDemo.setState({ showing: stepAfter(from, [...done, ...skipped]) ?? "end", praise: false });
}

/** Leaves out the step showing, and goes on. */
export function skipStep(): void {
  const { showing, done, skipped } = useDemo.getState();
  if (!showing || showing === "hello" || showing === "end") return;
  if (!done.includes(showing)) useDemo.setState({ skipped: [...new Set([...skipped, showing])] });
  nextTip();
}

/** Puts the tips away. "Guide" at the top brings them back. */
export const hideTips = (): void => useDemo.setState({ showing: null, praise: false });

/** Tells the tip what the mic is doing. Called by the voice bar. */
export function setMic(mic: VoiceState): void {
  if (isDemo() && useDemo.getState().mic !== mic) useDemo.setState({ mic });
}
