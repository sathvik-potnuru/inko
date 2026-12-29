# Inko

A voice-first gym tracker and buddy that speaks your language.

Say "Bench 60 kilo, 8 reps" and Inko fills in the set, starts your rest timer and
answers aloud, in English or one of 10 Indian languages. You can tap everything in
too, and logging works without internet.

Built for the Sarvam Year-End Hackathon, Resolution 02: Hit the Gym.

| | |
|---|---|
| **Website** | https://inko-gym.pages.dev |
| **Demo, no account needed** | https://inko-gym.pages.dev/demo |
| **Android app** | Download `inko.apk` from the [latest release](https://github.com/sathvik-potnuru/inko/releases/latest) |

The demo is a made-up person's gym with 8 weeks of workouts and a short guide with
five things to try. Nothing you do there is saved.

**On this page:** [Features](#features) · [App screens](#app-screens) · [How it works](#how-it-works) ·
[Sarvam products](#sarvam-products) · [Run it yourself](#run-it-yourself) ·
[Releases](#tests-and-releases) · [What's next](#whats-next) · [Docs](#docs)

## Features

In the order you meet them, from opening Inko to sharing a workout.

### 1. Getting started

- **Sign in your way:** Google, email and password, or continue as a guest. A guest can
  create an account later and keep every workout.
- **Your language:** English, Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Bengali,
  Gujarati, Punjabi or Odia. Buttons and gym words such as "set" stay in English.
- **Your goal:** give your name and how many days a week you want to train.
- **Inko's cat** says hi by name the first time, then good morning, afternoon or evening
  once a day. You can turn it off in Me.

### 2. Home

- What to train next, with buttons to start, to log by voice and to go hands-free.
- Your week as a barbell: a plate on each side for every day you trained.
- Your routines as cards, painted in the colour of the muscle they train most.

### 3. Choosing a workout

- **Routines:** start with Push 1, Pull 1 and Legs, or build your own by tapping, typing
  or speaking.
- **Train today** suggests the routine whose muscles have rested longest, and says why.
- **Train with a plan:** pick one of six ready-made weeks, or upload a photo, PDF or Word
  file. You check every line before Inko uses it.
- **Exercises:** 123 built in, each with a moving figure that shows how to do it, plus
  your own.
- **The gym:** a drawing of a gym. Tap a machine to see how to use it, or show Inko a photo
  of one.
- **Warm-up:** easy moves that suit the workout.
- **Injuries:** tell Inko what hurts, and it asks before adding an exercise that loads it.
  This is general guidance, not medical advice.

### 4. During a workout

- One exercise on each page, with its sets, goals and last two months.
- Weight, reps and time go in on Inko's own keypad. A barbell exercise shows which plates
  to put on each side.
- A rest timer starts after each set.
- **By voice**, you can:
  - log a set, or say "same again"
  - correct the last one: "no, 65 kilo tha", or "no, incline bench"
  - control the workout: "skip rest", "30 seconds more", "next exercise"
  - set a goal: "hafte mein 4 din gym jaana hai"
  - ask: "What was my best squat last month?" or "How am I doing?"
- **Hands-free** keeps listening between sets, so the phone can stay on the bench.
- **Undo** reverses the last thing you said.

### 5. After a workout

- A summary with time, volume, sets, personal records and muscles worked.
- **Your story:** an animated recap of your day or week. Post it to Community or share it.
  Most browsers can save it as a video; the Android app shares the words for now.
- **Post it:** up to 4 photos and a few words, for the people in your spaces.
- **Share it** to WhatsApp, X and other apps.

### 6. Progress

- Weekly volume, a painted month calendar, your streak, main lifts and personal records.
- Sets for each muscle. Tap one to see its exercises and workouts.
- **Ask Inko** about your training, typed or spoken. The answer is worked out on your
  device from your own workouts.
- **Body and food:** weight, measurements, calories, protein and water. Inko can read a
  meal or a body report from a photo, and nothing is saved until you've checked it.

### 7. Community

- **Spaces** for close friends and family, joined with a code or an invite. Members see
  each other's workouts and posts.
- **The week:** who kept to their own weekly goal. It counts days, never weights.
- **Friends:** add someone with their code. They have to accept, and being friends shares
  only a name.
- Sharing can be turned off in each space.

### 8. Make it yours

- Six themes, your own colours, six fonts, and text size, in light or dark.
- A male or female voice, or no spoken replies.
- kg or lb, and your usual rest time.
- **Reminders** in the Android app when your weekly goal is at risk: one a day at most, and
  never at night.
- Delete your account and all its data from Me.

### Your privacy

- Injuries stay on your device. Body and food numbers are never shown in a space, and are
  left out of a shared story unless you add them.
- Photos you post are private files, opened only by people who are allowed to see them.
  Their location is removed.
- Our server doesn't keep your recordings, meal photos or plan files. Sarvam keeps an
  uploaded plan for up to 8 days.

## App screens

These are the first designs, with sample data. The app looks different now. See
[screens and flow](docs/design/DESIGN.md) for the full list and flowcharts.

![Design of Inko's ten app screens](docs/design/images/app-screens.png)

## How it works

```mermaid
flowchart LR
  A[App or website] <--> B[(On your device)]
  B <-->|when online| C[(Supabase)]
  A -->|voice, photos, plans| D[Voice server on Cloudflare]
  D --> E[Sarvam AI]
```

1. **Your device comes first.** Everything is saved there, so logging works without internet:
   SQLite in the app, IndexedDB on the website.
2. **Supabase keeps a copy** when you're online and brings in changes from your other
   devices. Database rules let each person reach only their own data and what's shared
   with them.
3. **The voice server** checks your login and daily limit, holds the Sarvam key, and
   returns an action such as "add 1 set of bench, 60 kg, 8 reps". The app makes the change.
4. **Voice is double-checked.** Our own code never accepts a number that wasn't said. Then
   Sarvam Prism gives a second opinion, and if it doubts the result, Inko asks you to say
   it again.

Each person gets 25 voice commands, 25 spoken replies, 5 photos and 1 plan upload a day.

| Part | Built with |
|---|---|
| App and website | Expo (React Native), TypeScript, Zustand |
| Voice server | Hono on Cloudflare Workers |
| Database, login and photos | Supabase |
| Hosting and releases | Cloudflare Pages, Expo EAS, GitHub Actions |

```
apps/mobile       the app and the website
apps/api          the voice server
packages/shared   exercises and types both of them use
supabase          database files
docs              plans, guides and design
benchmarks        speech and question tests
```

## Sarvam products

| Product | Job in Inko | Status |
|---|---|---|
| Saaras V4 | Turns speech into text | [Working](apps/api/src/sarvam/saaras.ts) |
| Sarvam 105B | Understands the request and picks the action | [Working](apps/api/src/sarvam/llm.ts) |
| Sarvam Prism | Double-checks the action before it's saved | [Working](apps/api/src/sarvam/prism.ts) |
| Bulbul V4 Flash | Speaks the reply | [Working](apps/api/src/sarvam/bulbul.ts) |
| Sarvam Vision | Reads an uploaded workout plan | [Working](apps/api/src/sarvam/vision.ts) |
| Token Factory (gemma4) | Reads photos of meals, body reports and machines | [Working](apps/api/src/sarvam/photos.ts), accuracy not measured yet |
| Voice Agents | A buddy call when you skip a workout | Planned |

### How well it understands

- **Understanding:** 38 of 40 test sentences in Hindi, English and Hinglish were right, and
  none would have saved wrong data. We tuned Inko on these sentences, so expect a lower
  score on new ones.
- **Corrections are harder:** 6 of 8 sentences we never tuned for were right, and 1 could
  have changed the wrong set.
- **Hearing:** Saaras got every weight and rep right in 24 computer-made Hindi, Tamil and
  English clips, including 8 with moderate noise. Very loud noise broke half of 8 clips.
- **Not done yet:** a proper test with real people in a gym.

More in the [speech benchmark](benchmarks/speech/README.md).

## Run it yourself

You need Node.js 22.19 or newer. To put Inko online with your own accounts, follow
[LAUNCH.md](LAUNCH.md).

### The app

```bash
npm install
npm run dev:web
```

It opens at http://localhost:8081. To use your phone, see
[Test on your phone with Expo Go](LAUNCH.md#test-on-your-phone-with-expo-go).

Without Supabase, everything stays on the device, which is fine for trying it out.

### Supabase, for accounts, sync and Community

1. Create a Supabase project. In **Authentication > Sign In / Providers**, turn on
   **Allow anonymous sign-ins**.
2. In the SQL editor, run these files from [`supabase/migrations`](supabase/migrations)
   once each, in this order:
   1. `20261226000000_core_app.sql`
   2. `20261227000000_set_goals.sql`
   3. `20261227010000_custom_exercises.sql`
   4. `20261227020000_spaces.sql`
   5. `20261227030000_google_accounts.sql`
   6. `20261227040000_delete_account.sql`
   7. `20261228000000_posts.sql`
   8. `20261228010000_space_board.sql`
   9. `20261228020000_day_logs.sql`
   10. `20261229000000_friends.sql`
3. Copy `apps/mobile/.env.example` to `apps/mobile/.env`. Fill in the project URL and the
   **publishable (anon)** key. Never use the secret key: everything there ends up in the app.

For the Google button, see [Turn on Google sign-in](docs/guides/TURN_ON_GOOGLE.md).

### The voice server

1. Copy `apps/api/.env.example` to `apps/api/.env` and add your Sarvam API key.
2. Run `npm run dev:api` and keep it running next to `npm run dev:web`.
3. Open http://localhost:8790 to try it on its own: tap **Speak** and say a set, or type it.

| Command | What it does |
|---|---|
| `npm run dev:api` | Voice server for this computer, without the login check |
| `npm run dev:api:phone` | Also lets devices on the same Wi-Fi reach it. Not for public networks |
| `npm run dev:api:login` | Checks the login and daily limits, as it does online |

## Tests and releases

| Command | What it does |
|---|---|
| `npm run check` | Type checks and tests for the app and the server. Needs no key |
| `npm run eval` | Sends the test sentences to Sarvam. Uses a few credits |

- Every pull request is tested. Merging to `main` puts the website and voice server online.
- `staging` does the same for the [test site](https://staging.inko-gym.pages.dev).
- The Android app is released separately: **Actions > Release the Android app**, with a new
  version tag. So the app can be a little behind the website.
- New database files are run by hand in Supabase, before merging.

## What's next

- Starting a routine by voice, by its name.
- Voice for your own exercises.
- A buddy call when you skip a workout.
- Likes, comments and notifications in Community.
- Sharing your story as a picture from the Android app.

The full list and every decision are in [CONTEXT.md](CONTEXT.md).

## Docs

| Read | For |
|---|---|
| [CONTEXT.md](CONTEXT.md) | What we decided and why. Read it before changing the app |
| [skills.md](skills.md) | Design rules. Read it before changing a screen |
| [LAUNCH.md](LAUNCH.md) | Running Inko and putting it online |
| [How we put Inko online](docs/guides/HOW_WE_DEPLOYED.md) | Our own setup on Supabase and Cloudflare |
| [Design](docs/design/DESIGN.md) | The first screen designs and flowcharts |
| [Plan](docs/plan/INKO_PLAN.md) | Stages and costs, with the [build plan](docs/plan/INKO_BUILD_PLAN.md), [login and deployment](docs/plan/LOGIN_AND_DEPLOY.md), [confirming emails](docs/plan/CONFIRM_EMAIL.md) and [demo mode](docs/plan/DEMO_MODE.md) |
| [Sarvam](docs/sarvam/FLOW.md) | From speech to action, with [Saaras](docs/sarvam/SAARAS.md), [Sarvam 105B](docs/sarvam/SARVAM_105B.md), [Prism](docs/sarvam/PRISM.md) and [hands-free](docs/sarvam/HANDS_FREE.md) |

Adding a doc? See [how we organise them](docs/README.md).

## License

[MIT](LICENSE)
