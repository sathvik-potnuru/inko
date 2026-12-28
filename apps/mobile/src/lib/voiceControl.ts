/**
 * Carries out spoken commands that change no set: the rest timer, and moving between
 * exercises. They do the same as the timer's buttons and a swipe, so they need no Undo.
 */
import type { Control } from "@inko/shared";
import type { RestTimer } from "../store";
import type { VoiceText } from "./voiceText";

/** What a command can see and change. The store has the last three. */
export interface ControlTools {
  rest: RestTimer | null;
  /** How long "start rest" lasts when no time was said. */
  usualSeconds: number;
  now: number;
  /** Shows another exercise and returns its name, or null if there is none that way. */
  go: (to: "next" | "previous") => string | null;
  startRest: (seconds: number) => void;
  adjustRest: (bySeconds: number) => void;
  stopRest: () => void;
}

/**
 * @param text the replies in the person's language
 * @returns what to show and say. `ok` is false if there was nothing to do
 */
export function applyControl(control: Extract<Control, { type: "rest" | "go" }>, tools: ControlTools, text: VoiceText): { ok: boolean; message: string } {
  if (control.type === "go") {
    const name = tools.go(control.to);
    if (name !== null) return { ok: true, message: `${name}.` };
    return control.to === "next" ? { ok: true, message: text.lastExercise } : { ok: false, message: text.firstExercise };
  }
  if (control.do === "start") {
    const seconds = Math.round(control.seconds ?? tools.usualSeconds);
    tools.startRest(seconds);
    return { ok: true, message: text.restLeft(seconds) };
  }
  // The timer can run out while Inko is still working out what was said.
  const left = tools.rest ? Math.ceil((tools.rest.endsAt - tools.now) / 1000) : 0;
  if (left <= 0) return { ok: false, message: text.noRest };
  const after = control.do === "skip" ? 0 : left + Math.round(control.seconds);
  if (after <= 0) {
    tools.stopRest();
    return { ok: true, message: text.restSkipped };
  }
  tools.adjustRest(after - left);
  return { ok: true, message: text.restLeft(after) };
}
