/**
 * Whether this is the demo: Inko with made-up workouts, open to anyone before
 * they sign in. Real and demo never mix. In the demo nothing is saved on the
 * device, nothing is uploaded, and voice has its own guest login.
 *
 * This file only knows which mode it is, so saving, syncing and the login can all
 * ask it without needing each other. Entering and leaving are in demo.ts.
 */
import { create } from "zustand";
import type { StepId } from "./guide";

interface DemoState {
  on: boolean;
  /** Steps of the guide the person has really done. */
  done: StepId[];
  /** Whether the guide is open. */
  guide: boolean;
}

export const useDemo = create<DemoState>(() => ({ on: false, done: [], guide: false }));

export const isDemo = (): boolean => useDemo.getState().on;

/** Ticks steps of the guide. Does nothing outside the demo, so any screen can call it. */
export function markSteps(steps: readonly StepId[]): void {
  const { on, done } = useDemo.getState();
  const fresh = [...new Set(steps)].filter((s) => !done.includes(s));
  if (on && fresh.length > 0) useDemo.setState({ done: [...done, ...fresh] });
}
