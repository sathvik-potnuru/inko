# Inko: working context

The decisions the team has made, the tech stack, and what we've agreed to build
later. Read this before changing the app. If a decision changes, update this
file in the same commit.

Last updated 27 Dec 2026 (accounts, voice settings, double-check with Prism). Branch: `accounts-and-voice-limits`.

---

## What we're building now

A gym tracker that **works like Hevy and doesn't look like it**: workout
sessions, routines, set tables, rest timer, exercise history, PRs, calendar and
stats. It has light and dark themes in Inko's own black, white, ivory and bronze.

We built the **touch version first**. Voice fills in the same set rows that
touch does.

---

## Tech stack

| Part | Tool | Job |
|---|---|---|
| App | Expo (React Native) + TypeScript, Expo Router | One codebase for Android and web |
| Offline database | SQLite on the phone (`expo-sqlite`, `apps/mobile/src/db`) | Holds workouts, routines, the workout in progress and the sync queue; works with no internet |
| App state | Zustand (`apps/mobile/src/store.ts`) | What the screens read; loaded from SQLite at start and written back on every change |
| Backend for Sarvam | Hono on Cloudflare Workers (`apps/api`) | Checks the login and daily limits, holds the Sarvam key, turns speech into text, picks the action and speaks the reply |
| Database and login | Supabase (Postgres + Auth) | Email accounts and guests; keeps a copy of every workout and routine |
| Shared code | `packages/shared` | Exercise list and the types the app and server both use |
| Sharing the web app | Cloudflare (static export of the Expo web build) | A link anyone can open |
| Sharing the Android app | Expo EAS Build | An APK file to install |

### How data moves

```
Screens <-> Zustand store <-> SQLite on the phone   <- source of truth, works offline
                  |  when online, in the background
   v
Supabase (save_workout / save_routine functions, row-level security)
   ^
   |  later: the Hono server reads it for the buddy call
Hono on Cloudflare  ->  Sarvam (Saaras, 105B, Prism, Bulbul)
```

- **SQLite on the phone is the source of truth.** The app works with no
  internet at the gym and never waits for the network. Its tables match the
  Supabase ones, so syncing is a straight copy.
- **Supabase keeps a copy.** Each change goes into a queue that is sent when
  the app is online and Supabase keys are set. Without keys, the app runs
  fully on the phone. That's how it runs until the Supabase account exists.
- **Voice changes are made on the phone.** The app sends a clip and a short
  description of the workout. The server answers with actions, and the app
  applies them (`apps/mobile/src/lib/voice.ts`). The server saves only how many
  times each person used voice today.
- **The app talks to Supabase directly** for plain saving, with row-level
  security so each person only reaches their own rows. **Hono is only for
  Sarvam**, because the Sarvam key must never be in the app.

---

## Decisions

| # | Topic | Decision |
|---|---|---|
| 1 | Workouts | **Sessions, like Hevy**: start, log sets, finish. Not one log per day. This replaces the day-based `workouts` table in `docs/plan/INKO_BUILD_PLAN.md`. |
| 2 | Where data lives | **SQLite on the phone** first, then copied to Supabase when online. The app writes to Supabase directly. Hono handles only Sarvam. |
| 3 | Login | **Email and password, or continue as guest** (Supabase Auth). A guest who creates an account keeps the same user ID and workouts. Removing the app or clearing the browser loses a guest's data. Signing in downloads everything once; two phones don't update each other live. No "forgot password" until we have an email service. |
| 4 | Build order | Touch first, voice after. |
| 5 | Features | Hevy's core features: routines, rest timer, workout summary, exercise history, PRs, calendar, stats. |
| 6 | Theme | Dark, light or auto (follows the phone), chosen in Me. **Dark**: black with ivory `#F2E2C0`. **Light**: white and ivory with bronze `#6B5524`. The accent is for buttons, progress and ticked sets. |
| 7 | Week and day | Weeks start Monday. A day ends at 4 AM, so a late-night workout counts as one day. |
| 8 | Units | Saved in kg. The app shows kg or lb, chosen in Me. |
| 9 | Estimated max | weight × (1 + reps / 30), only for 12 reps or fewer, always labelled "estimated". |
| 10 | PRs | Heaviest weight, best estimated max, best set volume (weight × reps), and most reps. Warm-up sets don't count. |
| 11 | Exercises | Built-in list only (`packages/shared/src/exercises.ts`). Never change an id once sets are saved against it. |
| 12 | Entering numbers | Like Hevy: weight, reps and time are tap targets that open Inko's own keypad (digits, ± step of 2.5 kg / 5 lb / 1 rep, Next). No phone keyboard. |
| 13 | Sample routines | New installs start with **Push 1**, **Pull 1** and **Legs** (`src/lib/sampleRoutines.ts`). Reps are set, weights are left empty, **rest is 30 s between sets**. Deleted ones don't come back. The default rest for new exercises (Me) stays 1:30. |
| 14 | Web storage | SQLite runs on web too (WebAssembly). It needs the COOP/COEP headers in `metro.config.js` and `public/_headers`. |
| 15 | Web layout | On a wide screen the app is a phone-width column (max 440 px) in the middle, with plain space either side (black or ivory, by theme). |
| 16 | Confirmations | Inko's own pop-up (`components/Dialog.tsx`), never the browser's. It asks before cancelling a routine (always for a new one, only if changed for an existing one), deleting a routine, and discarding a workout. |
| 17 | Discard | A workout can be discarded from its header (bin icon), from the bottom of the workout, from the shrunk bar above the tabs, or when Finish finds no ticked sets. |
| 18 | First start | A separate welcome screen asks for a name and weekly goal before Home opens. |
| 19 | Home views | Home's title is a dropdown: **Home** (default) or **Community** (workouts from people you follow and your groups). Community shows **sample data** until sign-in and friends exist (`src/lib/community.ts`). |
| 20 | Font | Noto Sans, through `components/Text.tsx`: plain and easy to read, and English, Hindi and Telugu match. Telugu text uses Noto Sans Telugu automatically. Import Text and TextInput from there, not from react-native. |
| 21 | Hindi script | Inko's Hindi messages are written in Devanagari, not English letters. Gym words (workout, set, reps, goal), buttons, labels and exercise names stay in English. There's no language setting yet. **Voice replies** follow the language just spoken: English, Hindi or Telugu, and English for any other (`src/lib/voiceText.ts`). A sentence that could be in any language ("Bench 60 kilo, 8 reps") keeps the language of the reply before it. `test/i18n.test.ts` checks this: every reply exists in each language and in its own script, no Hindi or Telugu is spelled in English letters, and no Hindi shows whether Inko is a man or a woman. |
| 22 | Our own look | No set tables (Set / Previous / kg / Reps / tick) and no Duration / Volume / Sets strip: that's how Hevy looks. Sets are tiles, and one exercise is open at a time (`components/SetTiles.tsx`). |
| 23 | Finishing a set | A set needs its numbers first. If one is empty and there's none from last time, the Done button opens the keypad to ask for it. Pull-ups and dips can be done without a weight. |
| 24 | Spoken replies | Inko says each voice reply aloud with Bulbul V4 Flash. The app writes the words (`speech` in `src/lib/voice.ts`), because "60 kg × 8" is read as "times eight". Me has a switch to turn it off and a choice of a male or female voice, saved on the phone and not synced. Because of that choice, Inko's Hindi never uses "करता हूँ" or "करती हूँ". Tapping the mic silences Inko. Silent for the Undo button and when Sarvam can't be reached. |
| 25 | Voice login and limits | Every voice request needs the person's Supabase token. **60 commands and 60 spoken replies a day** for each person, 1,500 of each for everyone, counted in a Cloudflare Durable Object. The day changes at 4 AM in India. If a setting is missing, the server refuses everyone. |
| 26 | Logging out | Uploads first, then clears the phone. If something can't be uploaded, it asks. Guests have no log out button, because they couldn't get back in. |
| 27 | Double-check | After our own checks, Sarvam Prism scores how likely it is that we understood the set. Below 0.15, Inko asks instead of saving. Sets with no reps yet skip it, because Inko asks for the reps anyway. On by default, with a switch in Me, saved on the phone and not synced. If Prism is slow or down, the set is saved as usual. See `docs/sarvam/PRISM.md`. |

## App layout

Four tabs: **Home · Train · Progress · Me**. A started workout opens full
screen and can be shrunk to a bar above the tabs.

| Screen | What it does |
|---|---|
| Welcome | First start and after logging out: create account, sign in or continue as guest, then name and weekly goal. The greeting changes every 5 seconds: English, Telugu, Hindi |
| Account | Email and password, for creating an account or signing in |
| Home | Dropdown Home / Community. Home: weekly goal ring, this week's days, streak, Start workout, a mic button that opens a workout already listening, Inko's nudge, routines, recent workouts. Community: groups, feed filtered by All / Following / Groups |
| Train | Routines (tap to edit or delete, round button to start), start without a routine, exercise library |
| Active workout | Mic button; a progress strip with one part per exercise; one exercise open at a time with its sets as tiles and the current set in large numbers; the rest as one-line rows; set types; rest timer; notes; finish or discard |
| Workout summary | Time, volume, sets, PRs reached, sets per muscle |
| Exercise detail | Best numbers, estimated max chart, every past set, next-weight suggestion |
| Progress | Stat tiles, weekly volume chart, month calendar, sets per muscle, recent PRs, workout history |
| Me | Name, weekly goal, spoken replies on or off, male or female voice, double-check on or off, light or dark, kg or lb, default rest time, account (create, sign in, log out), sync status, delete my data |

---

## Later (agreed, not built yet)

**Voice** (the mic button on the active workout is done)
- "Start push one" / "start pull one" starts a saved routine by its name.
- Routine names are said the way they're written: "start push one" → **Push 1**.
- Inko speaks a short summary after a workout (Bulbul).
- A language setting in Me.

**App**
- Custom exercises made by the user.
- Google sign-in, confirming emails, and "forgot password" (needs our own email service).
- Fetching new workouts when the app opens, so two devices show the same data. In its own branch.
- Supersets, plate calculator, warm-up calculator, body measurements.

**Community, after sign-in**
- Real following and groups in Supabase, replacing the sample feed. Likes and comments saved; follow and join buttons.

**Later stages from `docs/plan/INKO_PLAN.md`**
- Friends and groups, the buddy call, meal photos, widgets.
- Goals by voice, and the `commands`, `goals` and `usage_daily` tables from the build plan.

---

## Running it

[LAUNCH.md](LAUNCH.md) is the step-by-step guide for running Inko and putting
it online on your own accounts: Supabase, the Cloudflare Pages web link
(`npm run deploy:web`), the Android APK through Expo EAS
(`npm run build:apk`, profiles in `apps/mobile/eas.json`), and the voice
server. The plan behind accounts and the voice server is
[LOGIN_AND_DEPLOY.md](docs/plan/LOGIN_AND_DEPLOY.md).

**Live now:** the web app is at https://inko-gym.pages.dev (Cloudflare Pages project
`inko-gym`) and the voice server at https://inko-api.inko-gym.workers.dev (Worker
`inko-api`). `npm run deploy:web` and `npm run deploy:api` update them from your computer.

See the README. In short: `npm install`, then `npm run dev:mobile` for the app
(press `w` for web) and `npm run dev:api` for the voice server.

Supabase keys go in `apps/mobile/.env` (see `.env.example`). Only the
**publishable (anon) key** goes in the app. The secret (service role) key never
goes in the app, the repo or a chat.
