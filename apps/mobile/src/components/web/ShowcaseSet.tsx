/**
 * The story of one set in a narrow window, such as on a phone: the set itself, large. Its
 * reps count up as the page scrolls, it lights up once it's said, one number is corrected,
 * and it ends up in a finished workout and in the weeks.
 *
 * There is no drawn phone here, because the visitor is already holding one, and leaving it
 * out also means a phone doesn't load the whole app a second time. There is no barbell
 * either: with nobody lifting it, it only seemed to float.
 */
import { useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { PlayStep } from "../../lib/phoneBridge";
import { sampleGym } from "../../lib/sampleGym";
import { CHAPTERS, lifterAt, ramp, REPS } from "../../lib/scrollStory";
import { finished, weeklyTotals, workoutSetCount, workoutVolume } from "../../lib/stats";
import styles from "./Showcase.module.css";
import { useChapters, useStory } from "./ShowcaseStage";
import { Tick } from "./Tick";

const WEEKS = 8;

/**
 * @param show the part of the page with the chapters. This stays in view while they scroll.
 * @param step the chapter being read
 * @param onStep called when another chapter reaches the middle of the window
 */
export function SetStage({ show, step, onStep }: { show: RefObject<HTMLElement | null>; step: PlayStep; onStep: (step: PlayStep) => void }) {
  const box = useRef<HTMLDivElement>(null);
  /** Reps finished at this point of the scroll. Null when none are counted, and with less motion turned on. */
  const [counted, setCounted] = useState<number | null>(null);
  useChapters(show, onStep);
  useStory(
    show,
    (story) => {
      setCounted(lifterAt(story).reps);
      box.current?.style.setProperty("--grow", ramp(story, 4.05, 4.6).toFixed(3));
    },
    // Without movement every drawing is complete.
    CHAPTERS.length,
  );
  return (
    <div className={styles.rail} aria-hidden="true">
      <div ref={box} className={styles.setStage}>
        <Board step={step} counted={counted} />
      </div>
    </div>
  );
}

/** What Inko knows so far. The last two chapters use the demo's own workouts. */
function Board({ step, counted }: { step: PlayStep; counted: number | null }) {
  const demo = useMemo(() => {
    const { workouts } = sampleGym();
    const push = finished(workouts)
      .filter((w) => w.name === "Push 1")
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
    // This week isn't over, so it would look like a bad one.
    return { push, weeks: weeklyTotals(workouts, WEEKS + 1).slice(0, WEEKS).map((w) => w.volumeKg) };
  }, []);

  if (step === "progress") {
    const most = Math.max(1, ...demo.weeks);
    return (
      <div key={step} className={styles.board}>
        <p className={styles.boardName}>Weight lifted each week</p>
        <div className={styles.boardWeeks}>
          {demo.weeks.map((kg, i) => (
            <i key={i} style={{ height: `${(kg / most) * 100}%`, "--i": i } as CSSProperties} />
          ))}
        </div>
        <p className={styles.boardNote}>{WEEKS} weeks from the demo</p>
      </div>
    );
  }
  if (step === "finish" && demo.push) {
    return (
      <div key={step} className={styles.board}>
        <p className={styles.boardName}>Push 1</p>
        <div className={`${styles.boardNumbers} ${styles.boardTotals}`}>
          <Big of={Math.round(workoutVolume(demo.push)).toLocaleString("en-US")} unit="kg lifted" />
          <Big of={workoutSetCount(demo.push)} unit="sets" />
        </div>
        <p className={styles.boardNote}>
          <Tick />
          Saved, from the demo
        </p>
      </div>
    );
  }
  // One board for the first three chapters, so the same numbers change in place.
  const logged = step === "set" || step === "fix";
  const fixed = step === "fix" && (counted ?? REPS.fixed) > REPS.first;
  return (
    <div key="set" className={styles.board}>
      <p className={styles.boardName}>Flat barbell bench</p>
      <div className={styles.boardNumbers}>
        <Big of={65} unit="kg" waiting={!logged} />
        <Big of={counted ?? (step === "fix" ? REPS.fixed : REPS.first)} unit="reps" changed={fixed} />
      </div>
      <p className={styles.boardNote}>
        {logged ? <Tick /> : <span className={styles.boardOpen} />}
        {fixed ? "Set 1, changed" : logged ? "Set 1, rest started" : "Set 1, not logged yet"}
      </p>
    </div>
  );
}

const Big = ({ of, unit, waiting, changed }: { of: ReactNode; unit: string; waiting?: boolean; changed?: boolean }) => (
  <div className={styles.big} data-waiting={waiting ? "yes" : undefined} data-changed={changed ? "yes" : undefined}>
    {of}
    <small>{unit}</small>
  </div>
);
