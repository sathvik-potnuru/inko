/**
 * Plays the demo's guide by itself, for the phone on the showcase page. Each step
 * puts the made-up gym in the state it has after that step, and shows the guide's
 * own tip for it. No voice request is made: the sentences and numbers are the ones
 * the guide asks people to say.
 *
 * Steps can be played in any order, so scrolling back works too: a step never
 * depends on the one before it having been shown.
 */
import { useStore } from "../store";
import { resetDemo } from "./demo";
import { hideTips, useDemo } from "./demoMode";
import type { PlayStep } from "./phoneBridge";
import { REPS as STORY_REPS } from "./scrollStory";

const WEIGHT = 65;
/** Reps of the first set at each step. Null while it isn't done yet. */
const REPS: Record<Exclude<PlayStep, "home">, number | null> = { start: null, set: STORY_REPS.first, fix: STORY_REPS.fixed, finish: STORY_REPS.fixed, progress: STORY_REPS.fixed };

/** A new Push 1 with its first set done, or not yet. */
function workoutWith(reps: number | null): void {
  const { active, discardWorkout, startWorkout, routines } = useStore.getState();
  if (active) discardWorkout();
  startWorkout(routines.find((r) => r.name === "Push 1")?.id);
  const bench = useStore.getState().active?.exercises[0];
  const first = bench?.sets[0];
  if (!bench || !first) return;
  // Push 1 plans 8 reps, but the story does fewer so the scroll is short. Its goal must match,
  // or the set the story calls done would show as a missed goal.
  useStore.getState().setGoal(bench.id, first.id, { ...(first.goal ?? { seconds: null }), weightKg: WEIGHT, reps: STORY_REPS.first });
  if (reps === null) return;
  useStore.getState().updateSet(bench.id, first.id, { weightKg: WEIGHT, reps });
  useStore.getState().toggleSetDone(bench.id, first.id);
}

/**
 * Puts the demo at a step.
 *
 * @param from the step it shows now, or null when a person has used the phone since
 * @returns the page to open. Its tip comes after that, with `showPlayedTip`
 */
export function playStep(step: PlayStep, from: PlayStep | null): string {
  // The finished workout must not stay when going back, and a person's own changes go too.
  if (from === null || from === "finish" || from === "progress" || step === "home") resetDemo();

  const state = useStore.getState();
  const bench = state.active?.exercises[0];
  const first = bench?.sets[0];
  // The old tip mustn't be seen on the new page, or take the new page for its own step.
  hideTips();
  if (step === "home") return "/";
  // Only the reps change, so the row stays where it is instead of being drawn again.
  if (step === "fix" && from === "set" && bench && first) state.updateSet(bench.id, first.id, { reps: REPS.fix });
  else if (step === "set" && from === "fix" && bench && first) state.updateSet(bench.id, first.id, { reps: REPS.set });
  else workoutWith(REPS[step]);

  let page = pageOf(step);
  if (step === "finish" || step === "progress") {
    // The rest of Push 1, with the numbers each row suggests.
    for (const e of useStore.getState().active?.exercises ?? []) for (const s of e.sets) if (!s.done) useStore.getState().toggleSetDone(e.id, s.id);
    const id = useStore.getState().finishWorkout();
    if (step === "finish" && id) page = `/history/${id}?summary=1`;
  }
  return page;
}

/** Shows a step's own tip. For once its page is open. "start" says what to say, the others what just happened. */
export function showPlayedTip(step: PlayStep): void {
  if (step !== "home") useDemo.setState({ showing: step === "start" ? "set" : step, praise: step !== "start", touch: false, list: false });
}

const pageOf = (step: PlayStep): string => (step === "home" ? "/" : step === "progress" ? "/progress" : "/workout");
