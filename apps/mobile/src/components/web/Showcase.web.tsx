/**
 * The website's showcase page (`/about`), for visitors who haven't started yet.
 * It tells the story of one set. While the opening and five chapters scroll, a
 * phone with the real demo stays in view and plays each step, beside a barbell the
 * scroll lifts (`ShowcaseStage.tsx`). A narrow window has only the set
 * itself, large (`ShowcaseSet.tsx`). Below it are the other features, joined by a
 * line that draws gym equipment (`ShowcaseLines.tsx`).
 *
 * Everything that moves with the scroll also moves back (`scrub.tsx`).
 *
 * The page is always dark, like that phone. It's plain HTML and CSS because it
 * only exists in browsers. Every colour still comes from `theme.ts`.
 */
import { AnekDevanagari_800ExtraBold } from "@expo-google-fonts/anek-devanagari";
import { AnekTelugu_800ExtraBold } from "@expo-google-fonts/anek-telugu";
import { Geist_400Regular, Geist_600SemiBold, Geist_800ExtraBold } from "@expo-google-fonts/geist";
import { useFonts } from "expo-font";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Image } from "react-native";
import { communityFeed } from "../../lib/community";
import { GREETINGS } from "../../lib/greetings";
import { STEPS as GUIDE, wordsToSay } from "../../lib/guide";
import type { PlayStep } from "../../lib/phoneBridge";
import { sampleGym } from "../../lib/sampleGym";
import { passing, ramp } from "../../lib/scrollStory";
import { estimatedMax, exerciseHistory } from "../../lib/stats";
import { useStore } from "../../store";
import { darkColors, darkMuscles, equipmentArt } from "../../theme";
import styles from "./Showcase.module.css";
import { GymLine, LastLift, LoadedBar } from "./ShowcaseLines";
import { SetStage } from "./ShowcaseSet";
import { Stage, usePhone, usePlay } from "./ShowcaseStage";
import { LastBar, SteelLine } from "./SteelBarbell";
import { Tick } from "./Tick";
import { ScrubArea, useScrub, useScrubStyle } from "./scrub";

const shown = {
  "--bg": darkColors.bg,
  "--card": darkColors.card,
  "--raised": darkColors.cardRaised,
  "--line": darkColors.border,
  "--text": darkColors.text,
  "--muted": darkColors.textMuted,
  "--faint": darkColors.textFaint,
  "--accent": darkColors.accent,
  "--accent-soft": darkColors.accentSoft,
  "--on-accent": darkColors.onAccent,
  "--done": darkColors.success,
  "--red": darkColors.danger,
  "--quiet": darkColors.chartPast,
  "--steel-high": equipmentArt.steel[0],
  "--steel-mid": equipmentArt.steel[1],
  "--steel-low": equipmentArt.steel[2],
  "--iron-high": equipmentArt.iron[0],
  "--iron-mid": equipmentArt.iron[1],
  "--iron-low": equipmentArt.iron[2],
} as CSSProperties;

/** From this width there's a phone to use beside the words. Below it, the visitor is probably holding one. */
const SIDE_BY_SIDE = "(min-width: 960px)";

// ---------------------------------------------------------------------------------------------

export function Showcase() {
  useFonts({ Geist_400Regular, Geist_600SemiBold, Geist_800ExtraBold, AnekDevanagari_800ExtraBold, AnekTelugu_800ExtraBold });
  const router = useRouter();
  const started = useStore((st) => st.profile.name.length > 0);
  const wide = useMedia(SIDE_BY_SIDE);
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const phone = usePhone(wide);
  const [step, setStep] = useState<PlayStep>("home");
  const scroller = useRef<HTMLDivElement>(null);
  const show = useRef<HTMLDivElement>(null);
  usePlay(phone, step);

  const startLabel = started ? "Open Inko" : "Start training";
  const start = () => router.push(started ? "/" : "/welcome");
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });

  useEffect(() => {
    document.title = "Inko: log your gym sets by saying them";
  }, []);

  return (
    <div className={styles.page} style={shown} ref={scroller}>
      <header className={styles.top}>
        <a className={styles.mark} href="/about" aria-label="Inko, top of the page" onClick={(e) => (e.preventDefault(), scroller.current?.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" }))}>
          inko
        </a>
        <nav className={styles.nav} aria-label="On this page">
          <button type="button" className={styles.navLink} onClick={() => goTo("features")}>
            Features
          </button>
          <button type="button" className={styles.navLink} onClick={() => goTo("how")}>
            How it works
          </button>
          <button type="button" className={styles.buttonSmall} onClick={start}>
            {startLabel}
          </button>
        </nav>
      </header>

      <ScrubArea root={scroller} still={still}>
        <main className={styles.main}>
          <div ref={show} className={styles.show}>
            {wide ? <Stage phone={phone} show={show} opening={step === "home"} onStep={setStep} /> : null}
            <div className={styles.words}>
              <Hero still={still} wide={wide} startLabel={startLabel} onStart={start} onWatch={() => goTo("features")} />
              <div id="features" className={styles.features}>
                {/* Below the opening, not over it, so the two can never overlap. */}
                {wide ? null : <SetStage show={show} step={step} onStep={setStep} />}
                {STORY.map((c) => (
                  <Chapter key={c.title} {...c} />
                ))}
              </div>
            </div>
          </div>

          {wide ? <GymLine piece="dumbbell" /> : <SteelLine />}
          <LoadedBar title="How a set gets logged" steps={STEPS} wide={wide} />

          <Feature
            title="Checked before it's saved"
            lead="Speech models slip on numbers. Inko places each number by the word beside it, and Sarvam Prism scores the whole set against what you said. If it doesn't fit, Inko asks you to say it again instead of guessing."
          >
            <Checked still={still} />
          </Feature>

          {wide ? <GymLine piece="rack" /> : <SteelLine />}
          <Feature
            title="Hands-free between sets"
            lead="Put the phone on the bench. The exercise, the set and the rest left stay large enough to read from there. Say “stop listening” when you're done."
          >
            <HandsFree still={still} />
          </Feature>

          <Languages />

          <section className={styles.wide} aria-labelledby="progress-title">
            <h2 id="progress-title" className={styles.bigTitle}>
              Progress you can read
            </h2>
            <p className={styles.body}>Records, estimated max, weekly volume, a calendar with your streak, and what to lift next time. All of it comes from the sets you logged.</p>
            <BenchChart wide={wide} />
          </section>

          {wide ? <GymLine piece="kettlebell" /> : <SteelLine />}
          <Feature
            title="Train with your people"
            lead="Make a space for your gym group or your family. You see each other's workouts and who kept to their weekly goal. Nobody outside the space does."
          >
            <SpaceBoard still={still} />
          </Feature>

          <section className={styles.offline} aria-labelledby="offline-title">
            <h2 id="offline-title" className={styles.bigTitle}>
              Works without signal
            </h2>
            <p className={styles.body}>Everything is saved on your phone first, so a basement gym with no network is fine. Inko uploads your workouts when you're back online.</p>
          </section>

          <footer className={styles.end}>
            {wide ? <LastLift /> : <LastBar />}
            <p className={styles.endLine}>Your next set is the first one Inko logs.</p>
            <div className={styles.actions}>
              <button type="button" className={styles.button} onClick={start}>
                {startLabel}
              </button>
              <a className={styles.buttonQuiet} href="/demo">
                Try the demo
              </a>
            </div>
            <p className={styles.credit}>
              Made for the Sarvam Year-End Hackathon. Speech by Saaras, understanding by Sarvam 105B, checking by Sarvam Prism, and the voice by Bulbul.
            </p>
          </footer>
        </main>
      </ScrubArea>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// The five chapters beside the phone. Each is one step of the demo's guide (CHAPTERS in
// lib/scrollStory.ts), in the same order.

const guideSays = (id: "set" | "fix", lang: "en" | "hi" | "te"): string => wordsToSay(GUIDE.find((s) => s.id === id)!, lang)!;

const STORY: { title: string; say?: string; body: string; long?: boolean }[] = [
  { title: "You lift. That's the hard part.", body: "Scroll to do the reps, and back up to undo them.", long: true },
  { title: "Then you say it.", say: guideSays("set", "en"), body: "Inko finds the exercise, fills in the weight and the reps, ticks the set and starts your rest." },
  { title: "Got two more? Say that.", say: guideSays("fix", "en"), body: "Inko knows which set you mean, and changes only that number." },
  { title: "Finish, and see what you did.", body: "The whole workout on one page: volume, sets for each muscle, and any new record." },
  { title: "Watch the weeks add up.", body: "Every set goes into your charts, your calendar and your records." },
];

function Chapter({ title, say, body, long }: (typeof STORY)[number]) {
  const box = useRef<HTMLElement>(null);
  const text = useRef<HTMLDivElement>(null);
  // The words stay in place, come in as their chapter starts and are gone before the next ones.
  useScrub(
    box,
    ({ top, height }, view) => {
      const el = text.current;
      if (!el) return 1;
      const place = parseFloat(getComputedStyle(el).top) || view * 0.35;
      // Under the phone there is no room to drift up: the words must be gone before they reach it.
      const under = place > view / 2;
      const left = top + height - (place + el.offsetHeight);
      return Math.min(ramp(top, place + Math.min(200, view * 0.14), place + 20), under ? ramp(left, -24, 60) : ramp(left, -120, 40));
    },
    (at) => text.current?.style.setProperty("opacity", at.toFixed(3)),
  );
  return (
    <section ref={box} data-chapter="" className={long ? `${styles.chapter} ${styles.chapterLong}` : styles.chapter}>
      <div ref={text} className={styles.chapterText}>
        <h2 className={styles.bigTitle}>{title}</h2>
        {say ? <p className={styles.chapterSay}>“{say}”</p> : null}
        <p className={styles.body}>{body}</p>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// The opening: what someone says, and the set it becomes.

type Script = "latin" | "devanagari" | "telugu";
interface Saying {
  said: string;
  lang: string;
  script: Script;
  kg: string;
  reps: string;
  note: string;
}

/** Sentences Inko is tested with, in the order a workout would go. The Hindi and Telugu ones come from the guide. */
const SAYINGS: Saying[] = [
  { said: "Bench saath kilo, paanch reps", lang: "hi-Latn", script: "latin", kg: "60", reps: "5", note: "Set 1" },
  { said: guideSays("set", "hi"), lang: "hi", script: "devanagari", kg: "65", reps: "5", note: "Set 2" },
  { said: guideSays("set", "te"), lang: "te", script: "telugu", kg: "65", reps: "5", note: "Set 3" },
  { said: guideSays("fix", "hi"), lang: "hi", script: "devanagari", kg: "65", reps: "7", note: "Set 3 changed" },
];
const WORD_MS = 170;
const ROW_AFTER_MS = 260;
const HOLD_MS = 2600;
const LEAVE_MS = 180;

interface Moment {
  saying: number;
  words: number;
  row: boolean;
  leaving: boolean;
}

/** Plays the sayings one after another, a word at a time, like Saaras writing them down. */
function useSayings(still: boolean): Moment {
  const [moment, setMoment] = useState<Moment>({ saying: 0, words: still ? 99 : 0, row: still, leaving: false });
  useEffect(() => {
    if (still) {
      setMoment({ saying: 0, words: 99, row: true, leaving: false });
      return;
    }
    let saying = 0;
    let words = 0;
    let phase: "words" | "row" | "leave" | "next" = "words";
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const total = SAYINGS[saying]!.said.split(" ").length;
      if (phase === "words") {
        words += 1;
        setMoment({ saying, words, row: false, leaving: false });
        if (words >= total) phase = "row";
        timer = setTimeout(tick, words >= total ? ROW_AFTER_MS : WORD_MS);
      } else if (phase === "row") {
        setMoment({ saying, words, row: true, leaving: false });
        phase = "leave";
        timer = setTimeout(tick, HOLD_MS);
      } else if (phase === "leave") {
        setMoment({ saying, words, row: true, leaving: true });
        phase = "next";
        timer = setTimeout(tick, LEAVE_MS);
      } else {
        saying = (saying + 1) % SAYINGS.length;
        words = 0;
        phase = "words";
        setMoment({ saying, words: 0, row: false, leaving: false });
        timer = setTimeout(tick, WORD_MS);
      }
    };
    setMoment({ saying: 0, words: 0, row: false, leaving: false });
    timer = setTimeout(tick, 400);
    return () => clearTimeout(timer);
  }, [still]);
  return moment;
}

/** The gym from the promo video. Its edges fade out in the page's CSS. */
const HERO_PICTURE = { width: "100%", height: "100%" } as const;

function Hero({ still, wide, startLabel, onStart, onWatch }: { still: boolean; wide: boolean; startLabel: string; onStart: () => void; onWatch: () => void }) {
  const moment = useSayings(still);
  const saying = SAYINGS[moment.saying]!;
  const words = saying.said.split(" ");
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      {wide ? null : <div className={styles.heroPicture}><Image source={require("../../../assets/gym.jpg")} resizeMode="cover" aria-hidden style={HERO_PICTURE} /></div>}
      <div className={styles.voice} aria-hidden="true">
        <div className={styles.saidBox}>
          <p className={`${styles.said} ${styles[saying.script]} ${moment.leaving ? styles.leaving : ""}`} lang={saying.lang}>
            <span className={styles.quote}>“</span>
            {words.map((w, i) => (
              <span key={`${moment.saying}-${i}`} className={i < moment.words ? styles.wordOn : styles.word}>
                {w}
                {i < words.length - 1 ? " " : ""}
              </span>
            ))}
            <span className={moment.words >= words.length ? styles.wordOn : styles.word}>”</span>
          </p>
        </div>
        <div className={`${styles.setRow} ${moment.row && !moment.leaving ? styles.setRowOn : ""}`}>
          <span className={styles.setName}>Flat barbell bench</span>
          <span className={styles.setNumber}>
            {saying.kg}
            <small>kg</small>
          </span>
          <span className={styles.setNumber}>
            {saying.reps}
            <small>reps</small>
          </span>
          <span className={styles.setNote}>
            <Tick />
            {saying.note}
          </span>
        </div>
      </div>
      <p className={styles.srOnly}>For example, say “Bench saath kilo, paanch reps” and Inko logs Flat barbell bench, 60 kg for 5 reps.</p>

      <h1 id="hero-title" className={styles.title}>
        Log every set by saying it.
      </h1>
      <p className={styles.lead}>
        Inko is a gym log you talk to between sets. Say the exercise, weight and reps in English, Hindi, Telugu or the mix you use at the gym, and Inko fills in the set.
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={onStart}>
          {startLabel}
        </button>
        <button type="button" className={styles.buttonQuiet} onClick={onWatch}>
          Watch one set
        </button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Features.

/** A mistake speech models really make: both numbers are right, but swapped. */
const MISREAD = [
  { read: 35, unit: "kg", said: 15 },
  { read: 15, unit: "reps", said: 35 },
] as const;

/** Words on one side, and the thing itself on the other. */
function Feature({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  const id = title.toLowerCase().replace(/[^a-z]+/g, "-");
  return (
    <section className={styles.feature} aria-labelledby={id}>
      <div>
        <h2 id={id} className={styles.bigTitle}>
          {title}
        </h2>
        <p className={styles.body}>{lead}</p>
      </div>
      {children}
    </section>
  );
}

function Checked({ still }: { still: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const [caught, setCaught] = useState(still);
  useEffect(() => {
    // Taken back when it leaves, so it plays again on the way up.
    if (!still) setCaught(inView);
  }, [inView, still]);
  return (
    <div ref={box} className={styles.check} data-caught={caught ? "yes" : "no"}>
      <p className={styles.checkLabel}>You say</p>
      <p className={styles.checkSaid}>“15 kilo, 35 reps”</p>
      <p className={styles.checkLabel}>It's read as</p>
      <div className={styles.misread}>
        {MISREAD.map(({ read, unit, said }) => (
          <p key={unit} className={styles.wrongNumber}>
            <span className={styles.wrongValue}>
              {read}
              <small>{unit}</small>
            </span>
            <span className={styles.youSaid}>You said {said}</span>
          </p>
        ))}
      </div>
      <div className={styles.verdict}>
        <p className={styles.askAgain}>“I didn't get that. Say it another way.”</p>
        <p className={styles.checkNote}>Both numbers were said, so a simple check would pass them. Prism sees they're the wrong way round, so Inko asks and saves nothing.</p>
      </div>
    </div>
  );
}

/** Three rows that slide past each other as the page scrolls. The middle one goes the other way. */
function Languages() {
  const box = useRef<HTMLElement>(null);
  useScrubStyle(box, ({ top, height }, view) => ramp(view - top, 0, view + height), 0.5);
  const rows = [GREETINGS.slice(0, 4), GREETINGS.slice(4, 8), GREETINGS.slice(8)];
  return (
    <section ref={box} className={styles.tongues} aria-labelledby="languages-title">
      <h2 id="languages-title" className={styles.bigTitle}>
        Answers in your language
      </h2>
      <p className={styles.body}>Turn on spoken replies and Inko confirms every set out loud, in a male or female voice, in any of these.</p>
      <div className={styles.tongueRows}>
        {rows.map((row, i) => (
          <ul key={i} className={styles.tongueRow}>
            {row.map((g) => (
              <li key={g.lang} lang={g.lang}>
                {g.name}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Hands-free: the bench view going round its loop.

type Stage = "listen" | "speak" | "answer" | "rest";
const LOOP: { stage: Stage; label: string }[] = [
  { stage: "listen", label: "Inko listens" },
  { stage: "speak", label: "You say the set" },
  { stage: "answer", label: "It answers" },
  { stage: "rest", label: "It listens again" },
];
/** Two sets of the same exercise, so the loop can go round. */
const ROUNDS = [
  { number: 2, said: "60 kilo, 5 reps", kg: "60", reps: "5" },
  { number: 3, said: "65 kilo, 4 reps", kg: "65", reps: "4" },
];
const REST_SECONDS = 30;
/** The rest runs ten times faster here, so the loop doesn't take half a minute. */
const REST_TICK_MS = 100;
const BARS = 28;

interface Scene {
  round: number;
  stage: Stage;
  words: number;
  restLeft: number;
}

function useHandsFree(still: boolean, playing: boolean): Scene {
  const [scene, setScene] = useState<Scene>({ round: 0, stage: still ? "answer" : "listen", words: 99, restLeft: REST_SECONDS });
  useEffect(() => {
    if (still) return setScene({ round: 0, stage: "answer", words: 99, restLeft: REST_SECONDS });
    if (!playing) return;
    let timer: ReturnType<typeof setTimeout>;
    let round = 0;
    const listen = () => {
      setScene({ round, stage: "listen", words: 0, restLeft: REST_SECONDS });
      timer = setTimeout(() => speak(1), 1400);
    };
    const speak = (words: number) => {
      setScene({ round, stage: "speak", words, restLeft: REST_SECONDS });
      const total = ROUNDS[round]!.said.split(" ").length;
      timer = setTimeout(() => (words < total ? speak(words + 1) : answer()), words < total ? 260 : 700);
    };
    const answer = () => {
      setScene({ round, stage: "answer", words: 99, restLeft: REST_SECONDS });
      timer = setTimeout(() => rest(REST_SECONDS), 1800);
    };
    const rest = (left: number) => {
      setScene({ round, stage: "rest", words: 99, restLeft: left });
      if (left > 0) timer = setTimeout(() => rest(left - 1), REST_TICK_MS);
      else {
        round = (round + 1) % ROUNDS.length;
        timer = setTimeout(listen, 400);
      }
    };
    listen();
    return () => clearTimeout(timer);
  }, [still, playing]);
  return scene;
}

const STATUS: Record<Stage, string> = { listen: "Listening", speak: "Hearing you", answer: "Answering", rest: "Resting, still listening" };

function HandsFree({ still }: { still: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const scene = useHandsFree(still, inView);
  const round = ROUNDS[scene.round]!;
  const words = round.said.split(" ");
  const resting = scene.stage === "rest";
  const clock = `0:${String(scene.restLeft).padStart(2, "0")}`;
  return (
    <div ref={box} className={styles.scene}>
      <div className={styles.glance} data-stage={scene.stage} data-playing={inView && !still ? "yes" : "no"} aria-hidden="true">
        <div className={styles.glanceTop}>
          <span className={styles.glanceMode}>
            <span className={styles.liveDot} />
            Hands-free
          </span>
          <span className={styles.glanceStatus}>{STATUS[scene.stage]}</span>
        </div>
        <p className={styles.glanceExercise}>Flat barbell bench</p>
        {resting ? (
          <>
            <p className={styles.glanceBig}>{clock}</p>
            <div className={styles.restTrack}>
              <div className={styles.restBar} style={{ transform: `scaleX(${scene.restLeft / REST_SECONDS})` }} />
            </div>
            <p className={styles.glanceNumbers}>{round.number < 3 ? `Then set ${round.number + 1} of 3` : "Then the next exercise"}</p>
          </>
        ) : (
          <>
            <p className={styles.glanceBig}>
              Set {round.number} of 3
            </p>
            <p className={styles.glanceNumbers}>
              <span className={scene.stage === "answer" ? styles.filled : styles.empty}>{round.kg}</span>
              <small>kg</small>
              <span className={styles.times}>×</span>
              <span className={scene.stage === "answer" ? styles.filled : styles.empty}>{round.reps}</span>
              <small>reps</small>
            </p>
          </>
        )}
        <div className={styles.wave}>
          {Array.from({ length: BARS }, (_, i) => (
            <span key={i} style={{ animationDelay: `${-((i * 137) % 900)}ms` }} />
          ))}
        </div>
        <p className={styles.glanceLine}>
          {scene.stage === "speak" ? (
            <span className={styles.heard}>
              “
              {words.map((w, i) => (
                <span key={i} className={i < scene.words ? styles.wordOn : styles.word}>
                  {w}
                  {i < words.length - 1 ? " " : ""}
                </span>
              ))}
              ”
            </span>
          ) : scene.stage === "answer" ? (
            <span className={styles.reply}>
              <Tick />
              Set {round.number}, {round.kg} kg × {round.reps}
            </span>
          ) : resting ? (
            <span className={styles.quiet}>Say “skip rest” to go on</span>
          ) : (
            <span className={styles.quiet}>Say the set when you're done</span>
          )}
        </p>
      </div>
      <p className={styles.srOnly}>
        Example: Inko listens. You say “60 kilo, 5 reps”. Inko answers “Set 2, 60 kg × 5”, starts the rest and keeps listening.
      </p>
      <ol className={styles.loop} aria-label="How hands-free goes">
        {LOOP.map((step) => (
          <li key={step.stage} className={step.stage === scene.stage ? styles.loopOn : undefined} aria-current={step.stage === scene.stage ? "step" : undefined}>
            {step.label}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Train with your people: a space's week, and its workouts coming in.

/** Made-up members, from the demo's Community, sorted like the app's board: share of the goal, then days. */
const BOARD = [
  { name: "Priya Nair", tint: "arms", days: 4, goal: 4 },
  { name: "Aarav Mehta", tint: "back", days: 3, goal: 4 },
  { name: "Rohan Gupta", tint: "core", days: 2, goal: 3 },
  { name: "Meera Iyer", tint: "shoulders", days: 1, goal: 3 },
];
const FEED_EVERY_MS = 2800;

function agoText(iso: string): string {
  const hours = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000));
  return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} d ago`;
}

function SpaceBoard({ still }: { still: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const [seen, setSeen] = useState(still);
  const feed = useMemo(() => communityFeed().slice(0, 4), []);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (inView) setSeen(true);
  }, [inView]);
  useEffect(() => {
    if (still || !inView) return;
    const timer = setInterval(() => setShown((n) => (n + 1) % feed.length), FEED_EVERY_MS);
    return () => clearInterval(timer);
  }, [still, inView, feed.length]);

  const post = feed[shown]!;
  return (
    <div ref={box} className={styles.space}>
      <div className={styles.spaceHead}>
        <span className={styles.spaceName}>6 AM Crew</span>
        <span className={styles.spaceWhen}>This week</span>
      </div>
      <ol className={styles.board} aria-label="Who kept to their weekly goal">
        {BOARD.map((m, i) => {
          const share = m.days / m.goal;
          return (
            <li
              key={m.name}
              className={m.name === post.person.name && seen ? `${styles.member} ${styles.memberOn}` : styles.member}
              style={{ "--delay": `${i * 140}ms` } as CSSProperties}
            >
              <span className={styles.avatar} style={{ background: darkMuscles[m.tint] }} aria-hidden="true">
                {m.name[0]}
              </span>
              <span className={styles.memberName}>{m.name}</span>
              <span className={styles.memberTrack} aria-hidden="true">
                <span className={styles.memberBar} style={{ transform: `scaleX(${seen ? share : 0})` }} />
              </span>
              <span className={styles.memberDays}>
                {share >= 1 ? <Tick /> : null}
                {m.days} of {m.goal} days
              </span>
            </li>
          );
        })}
      </ol>
      <div className={styles.feed} aria-live="off">
        <p key={post.id} className={still ? styles.feedLine : styles.feedLineIn}>
          <span className={styles.feedDot} style={{ background: darkMuscles[post.person.tint] }} aria-hidden="true" />
          <span>
            <strong>{post.person.name}</strong> finished {post.title}
            {post.prs > 0 ? `, ${post.prs} ${post.prs === 1 ? "record" : "records"}` : ""}
          </span>
          <span className={styles.feedAgo}>{agoText(post.at)}</span>
        </p>
      </div>
      <p className={styles.caption}>Made-up people, like the ones in the demo's Community.</p>
    </div>
  );
}

/** True while the element is on screen, so nothing plays where nobody can see it. */
function useInView(ref: RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? false), { threshold: 0.35 });
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return inView;
}

/** The demo's bench press, from the same made-up workouts the phone shows. */
function BenchChart({ wide }: { wide: boolean }) {
  const box = useRef<HTMLElement>(null);
  // The line is drawn by the scroll, and each workout's dot comes when the line reaches it.
  useScrub(box, passing, (at) => {
    const fig = box.current;
    if (!fig) return;
    fig.style.setProperty("--p", at.toFixed(4));
    const dots = fig.querySelectorAll<SVGElement>("circle");
    dots.forEach((dot, i) => (dot.style.opacity = at >= i / (dots.length - 1) - 0.001 ? "1" : "0"));
    fig.querySelector<SVGElement>("[data-last]")!.style.opacity = ramp(at, 0.9, 1).toFixed(3);
  });
  const points = useMemo(() => {
    const history = exerciseHistory(sampleGym().workouts, "flat_barbell_bench");
    return history
      .map(({ workout, sets }) => ({
        at: new Date(workout.startedAt).getTime(),
        best: Math.max(0, ...sets.filter((s) => s.type !== "warmup").map((s) => estimatedMax(s.weightKg, s.reps) ?? 0)),
      }))
      .filter((p) => p.best > 0)
      .sort((a, b) => a.at - b.at);
  }, []);
  if (points.length < 2) return null;

  // Drawn smaller in a narrow window, so its words stay readable.
  const W = wide ? 1100 : 420;
  const H = wide ? 340 : 250;
  const pad = { top: 52, bottom: 34, side: 8 };
  const lo = Math.floor(Math.min(...points.map((p) => p.best)) - 2);
  const hi = Math.ceil(Math.max(...points.map((p) => p.best)) + 2);
  const x = (i: number) => pad.side + (i / (points.length - 1)) * (W - 2 * pad.side);
  const y = (v: number) => pad.top + (1 - (v - lo) / (hi - lo)) * (H - pad.top - pad.bottom);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.best).toFixed(1)}`).join(" ");
  const first = points[0]!.best;
  const last = points[points.length - 1]!.best;
  const weeks = Math.round((Date.now() - points[0]!.at) / (7 * 24 * 3600 * 1000));

  return (
    <figure ref={box} className={styles.chart}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Estimated max on bench went from ${first.toFixed(0)} kg to ${last.toFixed(0)} kg over ${weeks} weeks.`}>
        <line className={styles.chartBase} x1={0} x2={W} y1={H - pad.bottom} y2={H - pad.bottom} />
        <path className={styles.chartLine} d={line} pathLength={1} />
        {points.map((p, i) => (
          <circle key={p.at} className={i === points.length - 1 ? styles.chartLast : styles.chartDot} cx={x(i)} cy={y(p.best)} r={i === points.length - 1 ? 8 : 4.5} />
        ))}
        <text className={styles.chartLabel} x={x(0)} y={H - 6}>
          {weeks} weeks ago
        </text>
        <text className={styles.chartLabel} x={W - pad.side} y={H - 6} textAnchor="end">
          Today
        </text>
        <text data-last="" className={styles.chartValue} x={x(points.length - 1) } y={y(last) - 22} textAnchor="end">
          {last.toFixed(1)} kg, estimated
        </text>
      </svg>
      <figcaption className={styles.caption}>Estimated max on bench for Arjun, the made-up lifter in the demo.</figcaption>
    </figure>
  );
}

const STEPS: { title: string; body: string }[] = [
  { title: "You say the set", body: "The way you'd say it to a friend at the gym." },
  { title: "Saaras writes it down", body: "Sarvam's speech model turns your words into text, in your language." },
  { title: "Sarvam 105B works it out", body: "Which exercise, what weight, how many reps, or whether you're fixing the last set." },
  { title: "Inko checks it", body: "Every number must have been said, and Sarvam Prism scores the set against your words." },
  { title: "It's saved, and said back", body: "The set lands on your phone, and Bulbul can read it back to you." },
];

function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = () => setOn(list.matches);
    list.addEventListener("change", onChange);
    onChange();
    return () => list.removeEventListener("change", onChange);
  }, [query]);
  return on;
}
