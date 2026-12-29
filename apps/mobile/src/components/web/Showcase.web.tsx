/**
 * The website's showcase page (`/about`), for visitors who haven't started yet.
 * What Inko does is on the left. On the right is the real app, running the demo
 * in a phone the visitor can use, which the page can drive (`PhoneBridge.tsx`).
 *
 * The page is always dark, like that phone. It's plain HTML and CSS because it
 * only exists in browsers. Every colour still comes from `theme.ts`.
 */
import { AnekDevanagari_800ExtraBold } from "@expo-google-fonts/anek-devanagari";
import { AnekTelugu_800ExtraBold } from "@expo-google-fonts/anek-telugu";
import { Geist_400Regular, Geist_600SemiBold, Geist_800ExtraBold } from "@expo-google-fonts/geist";
import { SofiaSansExtraCondensed_800ExtraBold } from "@expo-google-fonts/sofia-sans-extra-condensed/800ExtraBold";
import { useFonts } from "expo-font";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { communityFeed } from "../../lib/community";
import { dayFrom } from "../../lib/dayLog";
import { exerciseById, MUSCLE_LABEL } from "../../lib/exercises";
import { formatVolume } from "../../lib/format";
import { dayPart, helloWords, talkMs } from "../../lib/greeter";
import { GREETINGS } from "../../lib/greetings";
import { STEPS as GUIDE, wordsToSay } from "../../lib/guide";
import { readFromPhone, readToPhone, type ToPhone } from "../../lib/phoneBridge";
import { mostlyFor } from "../../lib/plates";
import { keyNow, makeRecap, type Recap, type Scene as StoryScene } from "../../lib/recap";
import { sampleGym } from "../../lib/sampleGym";
import { allPRs, dayKey, estimatedMax, exerciseHistory, formatPR, monthOf, PR_LABEL } from "../../lib/stats";
import { useStore } from "../../store";
import { darkColors, darkMuscles, enamel, inkOn, platePaint } from "../../theme";
import { GymCat } from "../GymCat";
import styles from "./Showcase.module.css";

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
} as CSSProperties;

/** The phone is drawn at this size, then made smaller to fit the window. */
/** A little narrower than most phones, so the app's words come out larger once the phone is scaled up. */
const SCREEN = { width: 360, height: 760 };
const BEZEL = 10;
const FRAME = { width: SCREEN.width + 2 * BEZEL, height: SCREEN.height + 2 * BEZEL };
/** Room for the words and buttons under the phone, and the bar at the top. */
const BELOW_PHONE = 84;
/** The Guide / Try it myself switch above the phone. */
const ABOVE_PHONE = 44;
const TOP_BAR = 64;

/** From this width the phone sits beside the words. Below it, "Try the demo" opens it full screen. */
const SIDE_BY_SIDE = "(min-width: 960px)";

// ---------------------------------------------------------------------------------------------

export function Showcase() {
  useFonts({ Geist_400Regular, Geist_600SemiBold, Geist_800ExtraBold, SofiaSansExtraCondensed_800ExtraBold, AnekDevanagari_800ExtraBold, AnekTelugu_800ExtraBold });
  const router = useRouter();
  const started = useStore((st) => st.profile.name.length > 0);
  const wide = useMedia(SIDE_BY_SIDE);
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const phone = usePhone();
  const scroller = useRef<HTMLDivElement>(null);

  useFollow(phone, wide);
  const active = useActiveChapter(scroller);
  const current = CHAPTERS.find((c) => c.id === active) ?? null;

  const startLabel = started ? "Open Inko" : "Start training";
  const start = () => router.push(started ? "/" : "/welcome");
  // Scrolls only the page itself: scrollIntoView would also move the app's frame around it and hide the top bar.
  const goTo = (id: string) => {
    const page = scroller.current;
    const to = document.getElementById(id);
    if (!page || !to) return;
    const top = to.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop - TOP_BAR;
    page.scrollTo({ top, behavior: still ? "auto" : "smooth" });
  };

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
          <span className={styles.nowShowing} aria-live="polite">
            {current ? (
              <>
                <span className={styles.nowNumber}>{String(CHAPTERS.findIndex((c) => c.id === current.id) + 1).padStart(2, "0")}</span>
                {current.label}
              </>
            ) : null}
          </span>
          <button type="button" className={styles.buttonSmall} onClick={start}>
            {startLabel}
          </button>
        </nav>
        <ol className={styles.rail} aria-label="Sections">
          {CHAPTERS.map((c, i) => {
            const at = CHAPTERS.findIndex((x) => x.id === active);
            return (
              <li key={c.id}>
                <button type="button" className={`${styles.railStep} ${i <= at ? styles.railDone : ""}`} aria-current={c.id === active ? "true" : undefined} aria-label={c.label} title={c.label} onClick={() => goTo(c.id)} />
              </li>
            );
          })}
        </ol>
      </header>

      <div className={styles.split}>
        <main className={styles.story}>
          <div data-follow={follow({ from: "inko-showcase", action: "open", page: "/" })}>
            <Hero still={still} wide={wide} startLabel={startLabel} onStart={start} onGuide={() => phone.send({ from: "inko-showcase", action: "guide" })} />
          </div>

          <Chapters still={still} wide={wide} send={phone.send} />

          <footer className={styles.end}>
            <p className={styles.endLine}>Your next set is the first one Inko logs.</p>
            <div className={styles.actions}>
              <button type="button" className={styles.button} onClick={start}>
                {startLabel}
              </button>
              {wide ? null : (
                <a className={styles.buttonQuiet} href="/demo">
                  Try the demo
                </a>
              )}
            </div>
            <p className={styles.credit}>
              Made for the Sarvam Year-End Hackathon. Speech by Saaras, understanding by Sarvam 105B, checking by Sarvam Prism, and the voice by Bulbul.
            </p>
          </footer>
        </main>

        {wide ? <Stage phone={phone} /> : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// The sections: one idea each, a screen tall on a laptop, so the page reads one step at a time.

const CHAPTERS = [
  { id: "follows", label: "It follows your workout" },
  { id: "checked", label: "Checked before it's saved" },
  { id: "languages", label: "Answers in your language" },
  { id: "hands-free", label: "Hands-free" },
  { id: "records", label: "Records" },
  { id: "calendar", label: "Your month" },
  { id: "story", label: "Your week, as a story" },
  { id: "people", label: "Train with your people" },
  { id: "cat", label: "Inko's cat" },
  { id: "how", label: "How it works" },
] as const;
type ChapterId = (typeof CHAPTERS)[number]["id"];

/** The section in the middle of the window, or null on the opening. */
function useActiveChapter(scroller: RefObject<HTMLDivElement | null>): ChapterId | null {
  const [active, setActive] = useState<ChapterId | null>(null);
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const watch = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive((e.target.id as ChapterId) || null);
      },
      { root, rootMargin: "-45% 0px -50% 0px" },
    );
    root.querySelectorAll("[data-chapter]").forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [scroller]);
  return active;
}

function Chapters({ still, wide, send }: { still: boolean; wide: boolean; send: (ask: ToPhone) => void }) {
  const phoneButton = (label: string, ask: ToPhone) => (wide ? { label, ask } : null);
  return (
    <>
      <Chapter id="follows" title="Say it like you would to a friend" lead="Inko knows the exercise on the screen and whether you're resting, so a few words are enough." follow={{ from: "inko-showcase", action: "workout" }} action={phoneButton("Start Push 1 on the phone", { from: "inko-showcase", action: "workout" })} send={send}>
        <Talk />
      </Chapter>

      <Chapter id="checked" title="Checked before it's saved" lead="Every number must match a word you said, and Sarvam Prism scores the set. If it doesn't fit, Inko asks again." follow={{ from: "inko-showcase", action: "workout" }} send={send}>
        <Checked still={still} />
      </Chapter>

      <Chapter id="languages" title="Answers in your language" lead="Inko says each set back out loud, in a male or female voice." send={send}>
        <Languages />
      </Chapter>

      <Chapter id="hands-free" title="Hands-free between sets" lead="Phone on the bench. Inko listens, logs, counts your rest, and listens again." follow={{ from: "inko-showcase", action: "workout" }} send={send}>
        <HandsFree still={still} />
      </Chapter>

      <Chapter id="records" title="Every record, found for you" lead="Inko spots each PR as you lift, and your estimated max shows where you're heading." follow={{ from: "inko-showcase", action: "open", page: "/progress" }} action={phoneButton("Open Progress on the phone", { from: "inko-showcase", action: "open", page: "/progress" })} send={send}>
        <Records />
        <BenchChart still={still} />
      </Chapter>

      <Chapter id="calendar" title="Your month, painted" lead="Each training day takes the colour of the muscle you worked most." follow={{ from: "inko-showcase", action: "open", page: "/progress" }} send={send}>
        <PaintedMonth still={still} />
      </Chapter>

      <Chapter id="story" title="Your week, as a story" lead="On Sunday evening, Inko plays your week back and says what each part does for your body." follow={{ from: "inko-showcase", action: "open", page: "/recap" }} action={phoneButton("Play the story on the phone", { from: "inko-showcase", action: "open", page: "/recap" })} send={send}>
        <Story still={still} />
      </Chapter>

      <Chapter id="people" title="Train with your people" lead="A space for your gym group or family. Friends see only your name until you share." follow={{ from: "inko-showcase", action: "open", page: "/community" }} action={phoneButton("Open Community on the phone", { from: "inko-showcase", action: "open", page: "/community" })} send={send}>
        <SpaceBoard still={still} />
      </Chapter>

      <Chapter id="cat" title="A hello from Inko's cat" lead="Turn it on in Me, and once a day it says hello by your name, in your language. Never during a workout." send={send}>
        <CatHello still={still} />
      </Chapter>

      <How />
    </>
  );
}

function Chapter({ id, title, lead, action, follow: screen, send, children }: { id: ChapterId; title: string; lead: string; action?: PhoneAction | null; follow?: ToPhone; send: (ask: ToPhone) => void; children?: ReactNode }) {
  const number = String(CHAPTERS.findIndex((c) => c.id === id) + 1).padStart(2, "0");
  return (
    <section id={id} data-chapter className={styles.chapter} aria-labelledby={`${id}-title`} data-follow={screen ? follow(screen) : undefined}>
      <p className={styles.kicker} aria-hidden="true">
        <span className={styles.kickerNumber}>{number}</span> / {String(CHAPTERS.length).padStart(2, "0")}
      </p>
      <h2 id={`${id}-title`} className={styles.featureTitle}>
        {title}
      </h2>
      <p className={styles.body}>{lead}</p>
      <div className={styles.chapterArt}>{children}</div>
      {action ? (
        <button type="button" className={styles.phoneLink} onClick={() => send(action.ask)}>
          <PhoneIcon />
          {action.label}
        </button>
      ) : null}
    </section>
  );
}

/** The demo's records: how many in its eight weeks, and the newest few. */
function Records() {
  const { count, newest } = useMemo(() => {
    const prs = allPRs(sampleGym().workouts).filter((r) => r.kind === "heaviest" || r.kind === "estimated_max");
    const latest = [...prs].sort((a, b) => (a.at < b.at ? 1 : -1));
    const seen = new Set<string>();
    const newest = latest.filter((r) => (seen.has(r.exerciseId) ? false : (seen.add(r.exerciseId), true))).slice(0, 3);
    return { count: prs.length, newest };
  }, []);
  if (!newest.length) return null;
  return (
    <div className={styles.records}>
      <p className={styles.recordsCount}>
        <span>{count}</span> records in eight weeks
      </p>
      <ul className={styles.recordsList}>
        {newest.map((r) => (
          <li key={`${r.exerciseId}-${r.kind}`}>
            <span className={styles.recordName}>{exerciseById(r.exerciseId)?.name ?? r.exerciseId}</span>
            <span className={styles.recordKind}>{PR_LABEL[r.kind]}</span>
            <span className={styles.recordValue}>{formatPR(r, "kg")}</span>
          </li>
        ))}
      </ul>
    </div>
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

/** What the demo's guide asks people to say, in its words for each language. */
const guideSays = (id: "set" | "fix", lang: "hi" | "te"): string => wordsToSay(GUIDE.find((s) => s.id === id)!, lang)!;

/** Sentences Inko is tested with, in the order a workout would go. The Hindi and Telugu ones come from the guide. */
const SAYINGS: Saying[] = [
  { said: "Bench saath kilo, aath reps", lang: "hi-Latn", script: "latin", kg: "60", reps: "8", note: "Set 1" },
  { said: guideSays("set", "hi"), lang: "hi", script: "devanagari", kg: "65", reps: "8", note: "Set 2" },
  { said: guideSays("set", "te"), lang: "te", script: "telugu", kg: "65", reps: "8", note: "Set 3" },
  { said: guideSays("fix", "hi"), lang: "hi", script: "devanagari", kg: "65", reps: "10", note: "Set 3 changed" },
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

function Hero({ still, wide, startLabel, onStart, onGuide }: { still: boolean; wide: boolean; startLabel: string; onStart: () => void; onGuide: () => void }) {
  const moment = useSayings(still);
  const saying = SAYINGS[moment.saying]!;
  const words = saying.said.split(" ");
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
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
      <p className={styles.srOnly}>For example, say “Bench saath kilo, aath reps” and Inko logs Flat barbell bench, 60 kg for 8 reps.</p>

      <h1 id="hero-title" className={styles.title}>
        Log every set by saying it.
      </h1>
      <p className={styles.lead}>
        Say the exercise, weight and reps between sets, in English, Hindi, Telugu or a mix. Inko fills in the set.
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={onStart}>
          {startLabel}
        </button>
        {wide ? (
          <button type="button" className={styles.buttonQuiet} onClick={onGuide}>
            Show me what to try
          </button>
        ) : (
          <a className={styles.buttonQuiet} href="/demo">
            Try the demo
          </a>
        )}
      </div>
    </section>
  );
}

function Tick() {
  return (
    <svg className={styles.tick} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" />
      <path d="M5.8 10.4l2.7 2.7 5.7-6" />
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------
// Features.

interface PhoneAction {
  label: string;
  ask: ToPhone;
}

/**
 * @param follow the screen the phone shows while this part of the page is in the middle of the window
 */
function PhoneIcon() {
  return (
    <svg className={styles.phoneIcon} viewBox="0 0 16 16" aria-hidden="true">
      <rect x="4" y="1.5" width="8" height="13" rx="2" />
      <path d="M7 12h2" />
    </svg>
  );
}

const TALK: { when: string; said: string; did: string; changed?: boolean; asked?: boolean }[] = [
  { when: "Bench on the screen", said: "60 kilo, 8 reps", did: "Set 2, 60 kg × 8" },
  { when: "During the rest", said: "No, 10 reps", did: "Set 2 is now 60 kg × 10", changed: true },
  { when: "After the rest", said: "65 kilo", did: "Inko asks “How many reps?”, and the mic opens", asked: true },
  { when: "Straight after", said: "6 reps", did: "Set 3, 65 kg × 6" },
  { when: "Any time", said: "Dumbbell curls, 12 kilo, 12 reps", did: "Dumbbell curl added, 12 kg × 12" },
];

function Talk() {
  return (
    <ol className={styles.talk} aria-label="What you say, and what Inko does">
      {TALK.map((t) => (
        <li key={t.said} className={styles.talkRow}>
          <span className={styles.talkWhen}>{t.when}</span>
          <span className={styles.talkSaid}>“{t.said}”</span>
          <span className={styles.talkDid}>
            {t.changed ? <EditMark /> : t.asked ? <MicMark /> : <Tick />}
            {t.did}
          </span>
        </li>
      ))}
    </ol>
  );
}

function MicMark() {
  return (
    <svg className={styles.edit} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9.25" />
      <rect x="7.6" y="4.6" width="4.8" height="7.4" rx="2.4" />
      <path d="M5.8 10.2a4.2 4.2 0 0 0 8.4 0M10 14.4v1.6" />
    </svg>
  );
}

function EditMark() {
  return (
    <svg className={styles.edit} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9.25" />
      <path d="M6.5 13.5l.6-2.4 5.2-5.2 1.8 1.8-5.2 5.2z" />
    </svg>
  );
}

function Checked({ still }: { still: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const [caught, setCaught] = useState(still);
  useEffect(() => {
    if (inView) setCaught(true);
  }, [inView]);
  return (
    <div ref={box} className={styles.check} data-caught={caught ? "yes" : "no"}>
      <p className={styles.talkSaid}>“15 kilo, 35 reps”</p>
      <p className={styles.checkWrong}>
        <span className={styles.cross} aria-hidden="true">
          ×
        </span>
        <span>
          Read as{" "}
          <s className={styles.strike}>
            <span>35 kg × 15 reps</span>
          </s>
          <span className={styles.caught}>Prism: doesn't match what you said</span>
        </span>
      </p>
      <p className={styles.checkNote}>Both numbers were said, so a simple check would pass it. This one doesn't match your words, so Inko asks again and saves nothing.</p>
    </div>
  );
}

function Languages() {
  return (
    <ul className={styles.languages} aria-label="Languages for spoken replies">
      {GREETINGS.map((g) => (
        <li key={g.lang} lang={g.lang}>
          {g.name}
        </li>
      ))}
    </ul>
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
  { number: 2, said: "60 kilo, 8 reps", kg: "60", reps: "8" },
  { number: 3, said: "65 kilo, 6 reps", kg: "65", reps: "6" },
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
        Example: Inko listens. You say “60 kilo, 8 reps”. Inko answers “Set 2, 60 kg × 8”, starts the rest and keeps listening.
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
/** True from the first time the element is mostly on screen: things that draw themselves do it once. */
function useSeen(ref: RefObject<HTMLElement | null>): boolean {
  const inView = useInView(ref);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (inView) setSeen(true);
  }, [inView]);
  return seen;
}

/** Milliseconds since `on` last became true, ticking with the screen while it stays true. */
function useClock(on: boolean): number {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!on) return;
    const start = performance.now() - ms;
    let frame = requestAnimationFrame(function tick(now) {
      setMs(now - start);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
    // Picks up where it stopped when it comes back on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  return ms;
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const PAINT_EVERY_MS = 55;

/** This month in the demo, painted the way Progress paints it (`MonthCalendar.tsx`). */
function PaintedMonth({ still }: { still: boolean }) {
  const box = useRef<HTMLElement>(null);
  const seen = useSeen(box) || still;
  const today = dayKey(new Date());
  const { month, name, weeksMet } = useMemo(() => {
    const now = new Date();
    const gym = sampleGym();
    const m = monthOf(gym.workouts, now.getFullYear(), now.getMonth());
    return { month: m, name: now.toLocaleDateString("en-IN", { month: "long" }), weeksMet: m.weeks.filter((w) => w.trained >= gym.profile.weeklyGoal).length };
  }, []);
  const order = month.weeks.flatMap((w) => w.days.flatMap((d) => (d?.names.length ? [d.key] : [])));

  return (
    <figure className={`${styles.month} ${seen ? styles.painted : ""}`} ref={box}>
      <div className={styles.monthHead}>
        <span className={styles.monthName}>{name}</span>
        <span className={styles.monthTotals}>
          {month.trained} workout days · {formatVolume(month.volumeKg, "kg")} · {weeksMet} {weeksMet === 1 ? "week" : "weeks"} on goal
        </span>
      </div>
      <div className={styles.monthGrid} role="img" aria-label={`${name} in the demo: ${month.trained} workout days, each painted in the colour of the muscle trained most.`}>
        {WEEKDAYS.map((d, i) => (
          <span key={`h${i}`} className={styles.weekday} aria-hidden="true">
            {d}
          </span>
        ))}
        {month.weeks.flatMap((w) =>
          w.days.map((d, i) => {
            if (!d) return <span key={`${w.key}-${i}`} aria-hidden="true" />;
            const number = Number(d.key.slice(8));
            if (!d.names.length) {
              return (
                <span key={d.key} className={`${styles.restDay} ${d.key === today ? styles.today : ""}`} aria-hidden="true">
                  {number}
                </span>
              );
            }
            const paint = enamel[mostlyFor(d.muscles) ?? ""] ?? platePaint.black;
            return (
              <span key={d.key} className={`${styles.trainDay} ${d.key === today ? styles.today : ""}`} aria-hidden="true" style={{ "--paint": paint, "--ink": inkOn(paint), "--delay": `${order.indexOf(d.key) * PAINT_EVERY_MS}ms` } as CSSProperties}>
                {number}
              </span>
            );
          }),
        )}
      </div>
      <ul className={styles.legend} aria-hidden="true">
        {month.muscles.map(({ muscle }) => (
          <li key={muscle}>
            <span className={styles.legendDot} style={{ background: enamel[muscle] }} />
            {MUSCLE_LABEL[muscle]}
          </li>
        ))}
      </ul>
    </figure>
  );
}

const STORY_SCENE_MS = 4500;
const COUNT_MS = 900;
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/** The demo's weekly story: this week once it has as much in it as last week, otherwise last week. */
function demoStory(): Recap | null {
  const gym = sampleGym();
  const now = keyNow("week");
  const thisWeek = makeRecap("week", now, gym);
  const lastWeek = makeRecap("week", dayFrom(now, -7), gym);
  if (!thisWeek) return lastWeek;
  return lastWeek && lastWeek.workouts.length > thisWeek.workouts.length ? lastWeek : thisWeek;
}

/** The same scenes as the story on the phone (`RecapPlayer.tsx`), from the demo's own week. */
function Story({ still }: { still: boolean }) {
  const story = useMemo(demoStory, []);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const [held, setHeld] = useState(false);
  const [index, setIndex] = useState(0);
  const playing = inView && !still && !held;
  const ms = useClock(playing);
  const startedAt = useRef(0);
  const sceneMs = ms - startedAt.current;
  const count = story?.scenes.length ?? 0;

  useEffect(() => {
    if (playing && sceneMs >= STORY_SCENE_MS && count) {
      startedAt.current = ms;
      setIndex((i) => (i + 1) % count);
    }
  }, [playing, sceneMs, ms, count]);
  if (!story || !count) return null;

  const go = (by: number) => {
    startedAt.current = ms;
    setIndex((i) => (i + by + count) % count);
  };
  const scene = story.scenes[index]!;
  const p = still ? 1 : ease(sceneMs / COUNT_MS);

  return (
    <div className={styles.storyWrap}>
      <div className={styles.storyCard} ref={box} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} role="group" aria-roledescription="story" aria-label={`Arjun's story: ${story.when}`}>
        <div className={styles.storyBars} aria-hidden="true">
          {story.scenes.map((x, i) => (
            <span key={x.id} className={styles.storyBar}>
              <span style={{ width: `${i < index ? 100 : i > index ? 0 : still ? 100 : Math.min(100, (sceneMs / STORY_SCENE_MS) * 100)}%` }} />
            </span>
          ))}
        </div>
        <p className={styles.storyWhen}>{story.when}</p>
        <div className={styles.storyScene} key={scene.id} aria-live="polite">
          <p className={styles.storyTitle}>{scene.title}</p>
          <p className={styles.storyValue}>{scene.show(scene.to * p)}</p>
          <p className={styles.storyLabel}>{scene.label}</p>
          <StoryPicture scene={scene} p={p} />
          <p className={styles.storyWhy}>{scene.why}</p>
        </div>
        <button type="button" className={styles.storyBack} aria-label="Previous scene" onClick={() => go(-1)} />
        <button type="button" className={styles.storyNext} aria-label="Next scene" onClick={() => go(1)} />
      </div>
      <p className={styles.caption}>Arjun's week, from the demo's made-up workouts. Tap either side to move through it.</p>
    </div>
  );
}

function StoryPicture({ scene, p }: { scene: StoryScene; p: number }) {
  if (scene.id === "lift") {
    // A bar with the plates the story counts, sliding on from the ends.
    const plates = Array.from({ length: Math.max(1, Math.min(6, scene.plates)) }, (_, i) => i);
    const paint = [platePaint.red, platePaint.blue, platePaint.yellow, platePaint.green, platePaint.white, platePaint.black];
    return (
      <svg className={styles.storyArt} viewBox="0 0 320 90" aria-hidden="true">
        <rect x="10" y="41" width="300" height="8" rx="4" fill={platePaint.steel} />
        {plates.map((i) => {
          const x = 92 - i * 16 - (1 - p) * 60;
          const h = 74 - i * 6;
          return (
            <g key={i} opacity={p}>
              <rect x={x} y={45 - h / 2} width="13" height={h} rx="3" fill={paint[i]} />
              <rect x={320 - x - 13} y={45 - h / 2} width="13" height={h} rx="3" fill={paint[i]} />
            </g>
          );
        })}
      </svg>
    );
  }
  if (scene.id === "muscles") {
    const most = Math.max(1, ...scene.bars.map((b) => b.sets));
    return (
      <ul className={styles.storyBarsList} aria-hidden="true">
        {scene.bars.slice(0, 5).map((b) => (
          <li key={b.name}>
            <span>{b.name}</span>
            <span className={styles.storyTrack}>
              <span style={{ width: `${(b.sets / most) * 100 * p}%`, background: enamel[b.name.toLowerCase()] ?? platePaint.steel }} />
            </span>
            <span>{Math.round(b.sets * p)}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (scene.id === "food") {
    const r = 34;
    const round = 2 * Math.PI * r;
    return (
      <svg className={styles.storyArt} viewBox="0 0 320 90" aria-hidden="true">
        <circle cx="160" cy="45" r={r} className={styles.storyRingBack} />
        <circle cx="160" cy="45" r={r} className={styles.storyRing} strokeDasharray={round} strokeDashoffset={round * (1 - Math.min(1, scene.fill) * p)} transform="rotate(-90 160 45)" />
      </svg>
    );
  }
  if (scene.id === "stronger") {
    const lo = Math.min(...scene.points);
    const hi = Math.max(...scene.points);
    const x = (i: number) => 20 + (i / Math.max(1, scene.points.length - 1)) * 280;
    const y = (v: number) => 78 - ((v - lo) / Math.max(1, hi - lo)) * 64;
    const d = scene.points.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    return (
      <svg className={styles.storyArt} viewBox="0 0 320 90" aria-hidden="true">
        <path className={styles.storyLine} d={d} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - p} />
      </svg>
    );
  }
  return (
    <ol className={styles.storyDays} aria-hidden="true">
      {scene.days.map((d, i) => (
        <li key={i} className={d.done && p >= (i + 1) / scene.days.length ? styles.storyDayDone : undefined}>
          {d.letter}
        </li>
      ))}
    </ol>
  );
}

/** The languages the cat says hello in here, and how long each one stays. */
const HELLO_LANGS = ["en", "hi", "te", "ta", "bn"] as const;
const HELLO_MS = 3200;

/** Inko's cat, as the app draws it (`GymCat.tsx`), greeting the demo's lifter. */
function CatHello({ still }: { still: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const ms = useClock(inView && !still);
  const part = dayPart(new Date().getHours());
  const turn = Math.floor(ms / HELLO_MS) % HELLO_LANGS.length;
  const into = ms % HELLO_MS;
  const words = helloWords(part, "Arjun", HELLO_LANGS[turn]!);
  const talking = !still && into < talkMs(words.title) ? into : null;
  const script = words.lang === "hi" ? styles.devanagari : words.lang === "te" ? styles.telugu : "";

  return (
    <div className={styles.cat} ref={box}>
      <div className={styles.catArt} aria-hidden="true">
        <GymCat size={132} ms={still ? 0 : ms} talking={talking} waving={!still && into < 1400} />
      </div>
      <p key={turn} className={`${styles.catSays} ${script}`} lang={words.lang}>
        {words.title}
      </p>
    </div>
  );
}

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
function BenchChart({ still }: { still: boolean }) {
  const box = useRef<HTMLElement>(null);
  const seen = useSeen(box) || still;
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

  const W = 560;
  const H = 180;
  const pad = { top: 18, bottom: 26, side: 6 };
  const lo = Math.floor(Math.min(...points.map((p) => p.best)) - 2);
  const hi = Math.ceil(Math.max(...points.map((p) => p.best)) + 2);
  const x = (i: number) => pad.side + (i / (points.length - 1)) * (W - 2 * pad.side);
  const y = (v: number) => pad.top + (1 - (v - lo) / (hi - lo)) * (H - pad.top - pad.bottom);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.best).toFixed(1)}`).join(" ");
  const first = points[0]!.best;
  const last = points[points.length - 1]!.best;
  const weeks = Math.round((Date.now() - points[0]!.at) / (7 * 24 * 3600 * 1000));

  return (
    <figure className={`${styles.chart} ${seen ? styles.drawn : ""}`} ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Estimated max on bench went from ${first.toFixed(0)} kg to ${last.toFixed(0)} kg over ${weeks} weeks.`}>
        <line className={styles.chartBase} x1={0} x2={W} y1={H - pad.bottom} y2={H - pad.bottom} />
        <path className={styles.chartLine} d={line} pathLength={1} />
        {points.map((p, i) => (
          <circle key={p.at} className={i === points.length - 1 ? styles.chartLast : styles.chartDot} cx={x(i)} cy={y(p.best)} r={i === points.length - 1 ? 5 : 2.5} />
        ))}
        <text className={styles.chartLabel} x={x(0)} y={H - 6}>
          {weeks} weeks ago
        </text>
        <text className={styles.chartLabel} x={W - pad.side} y={H - 6} textAnchor="end">
          Today
        </text>
        <text className={styles.chartValue} x={x(points.length - 1) - 10} y={y(last) - 12} textAnchor="end">
          {last.toFixed(1)} kg, estimated
        </text>
      </svg>
      <figcaption className={styles.caption}>Estimated max on bench for Arjun, the made-up lifter in the demo. The phone shows the same workouts.</figcaption>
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

function How() {
  return (
    <section id="how" data-chapter className={styles.chapter} aria-labelledby="how-title">
      <p className={styles.kicker} aria-hidden="true">
        <span className={styles.kickerNumber}>{String(CHAPTERS.length).padStart(2, "0")}</span> / {String(CHAPTERS.length).padStart(2, "0")}
      </p>
      <h2 id="how-title" className={styles.featureTitle}>
        How a set gets logged
      </h2>
      <ol className={styles.steps}>
        {STEPS.map((s) => (
          <li key={s.title} className={styles.step}>
            <span className={styles.stepTitle}>{s.title}</span>
            <span className={styles.stepBody}>{s.body}</span>
          </li>
        ))}
      </ol>
      <p className={styles.offline}>No signal in the gym? Everything is saved on the phone first and uploads when you're back online.</p>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// The phone.

interface Phone {
  frame: RefObject<HTMLIFrameElement | null>;
  /** Whether the app in the phone has started and can be asked things. */
  ready: boolean;
  /** Whether a tip of the guide is showing: Guide mode. */
  tips: boolean;
  /** The phone's page, and when it was last touched. Refs, so following reads them without starting again. */
  path: RefObject<string>;
  touchedAt: RefObject<number>;
  send: (ask: ToPhone) => void;
}

function usePhone(): Phone {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<{ path: string; tips: boolean } | null>(null);
  const touchedAt = useRef(0);
  const path = useRef("/");

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const said = readFromPhone(e.data);
      if (said?.event === "touch") touchedAt.current = Date.now();
      else if (said) {
        path.current = said.path;
        setState({ path: said.path, tips: said.tips });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const send = (ask: ToPhone) => frame.current?.contentWindow?.postMessage(ask, window.location.origin);
  return { frame, ready: state !== null, tips: state?.tips ?? false, path, touchedAt, send };
}

/** A screen for the phone, written into the page so the part of the page that wants it carries it. */
const follow = (screen: ToPhone): string => JSON.stringify(screen);

/** After someone touches the phone, the page leaves it alone for this long. */
const HANDS_OFF_MS = 15_000;

/**
 * The phone follows the page: as each part reaches the middle of the window, the
 * phone opens its screen. Someone using the phone takes over, and the page waits
 * until they've left it alone for a while.
 */
function useFollow(phone: Phone, wide: boolean) {
  const latest = useRef(phone);
  latest.current = phone;
  useEffect(() => {
    if (!wide) return;
    const watch = new IntersectionObserver(
      (entries) => {
        const { ready, path, touchedAt, send } = latest.current;
        const entry = entries.find((e) => e.isIntersecting);
        if (!entry || !ready || Date.now() - touchedAt.current < HANDS_OFF_MS) return;
        const screen = readToPhone(JSON.parse((entry.target as HTMLElement).dataset.follow ?? "null"));
        if (!screen) return;
        const there = screen.action === "open" ? path.current === screen.page : screen.action === "workout" ? path.current === "/workout" : false;
        if (!there) send(screen);
      },
      // A thin line across the middle of the window.
      { rootMargin: "-48% 0px -48% 0px" },
    );
    document.querySelectorAll<HTMLElement>("[data-follow]").forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [wide]);
}

function Stage({ phone }: { phone: Phone }) {
  const scale = usePhoneScale();
  return (
    <aside className={styles.stage} aria-label="Try Inko on this phone">
      <div className={styles.modeRow} style={{ width: FRAME.width * scale }}>
        <div className={styles.modes} role="group" aria-label="How to use the phone">
          <button type="button" className={styles.mode} aria-pressed={phone.tips} disabled={!phone.ready} onClick={() => phone.send({ from: "inko-showcase", action: "tips", on: true })}>
            Guide
          </button>
          <button type="button" className={styles.mode} aria-pressed={!phone.tips} disabled={!phone.ready} onClick={() => phone.send({ from: "inko-showcase", action: "tips", on: false })}>
            Try it myself
          </button>
        </div>
      </div>
      <div className={styles.phoneBox} style={{ width: FRAME.width * scale, height: FRAME.height * scale }}>
        <div className={styles.phone} style={{ width: FRAME.width, height: FRAME.height, padding: BEZEL, transform: `scale(${scale})` }}>
          <iframe
            ref={phone.frame}
            className={styles.screen}
            src="/demo"
            title="Inko demo with a made-up gym"
            allow="microphone; autoplay"
            width={SCREEN.width}
            height={SCREEN.height}
          />
          {phone.ready ? null : (
            <div className={styles.loading} role="status">
              Opening the demo
            </div>
          )}
        </div>
      </div>

      <div className={styles.controls}>
        <div className={styles.stageActions}>
          <button type="button" className={styles.inlineButton} disabled={!phone.ready} onClick={() => phone.send({ from: "inko-showcase", action: "guide" })}>
            What to try
          </button>
          <button type="button" className={styles.inlineButton} disabled={!phone.ready} onClick={() => phone.send({ from: "inko-showcase", action: "reset" })}>
            Start over
          </button>
        </div>
        <p className={styles.stageNote}>Sample data from a made-up gym. Nothing you do here is saved.</p>
      </div>
    </aside>
  );
}

/** How much smaller the phone must be to fit the window's height. */
function usePhoneScale(): number {
  // Up to 1.2, so on a tall window the app is as easy to read as on a real phone.
  const fit = () => Math.min(1.2, Math.max(0.6, (window.innerHeight - TOP_BAR - ABOVE_PHONE - BELOW_PHONE - 32) / FRAME.height));
  const [scale, setScale] = useState(fit);
  useEffect(() => {
    const onResize = () => setScale(fit());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return scale;
}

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
