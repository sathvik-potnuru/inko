# inko
Inko: a voice-first gym tracker and buddy that speaks your language.


Built for the Sarvam Year-End Hackathon, Resolution 02: Hit the Gym.

## Try it without an account

Open **https://inko-gym.pages.dev/demo**. It's a made-up person's gym with 8 weeks of
workouts, and a guide with five things to try, such as saying "Bench 65 kilo, 8 reps".
Nothing you do there is saved. Exit takes you to the welcome page to start your own.

## Status

**App:** the touch version runs on web and is made for Android too. It covers
workouts with sets, ticks and a rest timer, routines, the exercise library,
workout summaries with PRs, exercise history with charts, a calendar and stats.
Data is kept on the device (SQLite in the app, IndexedDB on the website) and copied to Supabase when online, once
Supabase keys are added. Decisions and the "later" list are in
[CONTEXT.md](CONTEXT.md).

**Voice server:** it can hear and understand one command. It takes a voice clip or
typed text, turns speech into words with Saaras V4, and uses Sarvam 105B to choose
an action such as "add 1 set of bench, 60 kg, 8 reps". Our own code then checks the
answer: a number that wasn't in the sentence is never accepted. Then Sarvam Prism gives
a second opinion, and if it doubts the result, Inko asks you to say it again. You can
turn that off under Me.

**Voice in the app:** the workout screen has a mic button. Tap it, say the set, and
tap again. The app fills in and ticks the next row, starts the rest timer, and shows
what it heard with an Undo button. You can also correct the last set by voice. The
server saves nothing; the app does. Inko then says the result aloud in English or
one of 10 Indian languages. Tested in a browser with recorded clips and tried on an Android phone, not
yet in a gym. Goals and summaries by voice come later.

On our 40 test sentences in Hindi, English and Hinglish, the last run got 38
right, with none that would have saved wrong data. Sentences where people correct
themselves are harder: of 8 that we never tuned for, it got 6 right, and 1 could have
changed the wrong set. Understanding took about 0.4
seconds. We used these sentences to improve the instructions, so expect a
somewhat lower score on new ones.

Speech tests used 24 computer-generated Hindi, Tamil and English clips made with
Bulbul. Saaras got every weight and rep right, including 8 clips with moderate
noise. Very loud noise broke half of 8 clips, and Dictate and Saaras v3 did no
better. Cutting off the first word lost the exercise name. So the test page shows
when to speak, keeps recording briefly after Stop, and warns about loud
backgrounds. We still need to test with real people in a gym.

## Run the app

To put it online with your own Supabase, Cloudflare and Expo accounts (web
link, Android APK), follow [LAUNCH.md](LAUNCH.md).

Needs Node.js 22.19 or newer.

1. `npm install`
2. `npm run dev:web` opens the app in the browser at http://localhost:8081.
3. To use your phone, follow
   [Test on your phone with Expo Go](LAUNCH.md#test-on-your-phone-with-expo-go).

Without Supabase keys the app keeps everything on the device, which
is fine for trying it out. To also copy data to Supabase:

1. Create a Supabase project. In Authentication > Sign In / Providers, turn on
   **Allow anonymous sign-ins**.
2. Run `supabase/migrations/20261226000000_core_app.sql`, `20261227000000_set_goals.sql`, `20261227010000_custom_exercises.sql`, `20261227020000_spaces.sql`, `20261227030000_google_accounts.sql`, `20261227040000_delete_account.sql`, `20261228000000_posts.sql`, `20261228010000_space_board.sql`, `20261228020000_day_logs.sql`, `20261229000000_friends.sql` and `20261230000000_post_audience.sql`, in that order, in the SQL editor.
3. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and fill in the
   project URL and the **publishable (anon)** key. Never the secret key.

## Run the server

Needs Node.js 22.19 or newer and a Sarvam API key.

1. `npm install`
2. Copy `apps/api/.env.example` to `apps/api/.env` and add your key.
3. `npm run dev:api`
4. Open http://localhost:8790, tap **Speak** and say a set, or type it.

This voice test page uses the same route as the app. Without a key it
still records and reaches the server, then says the key is missing.

`npm run check` runs the type checks and tests for the server and the app. It needs
no key. `npm run eval` sends the test sentences to the real Sarvam API and uses a
few credits.

To use the mic in the app, keep the server running next to `npm run dev:web`. For a
phone, start it with `npm run dev:api:phone` instead, which lets other devices on the
same Wi-Fi reach it. Don't do this on a public network. The full steps are in
[LAUNCH.md](LAUNCH.md#test-on-your-phone-with-expo-go).

`npm run dev:api` skips the login check, so it needs no Supabase project. Online, the
server refuses anyone without a login and limits voice use each day. To try that on
your computer, use `npm run dev:api:login`. See [LAUNCH.md](LAUNCH.md#5-voice-server-on-cloudflare-workers).

## Sarvam products

| Product | Job in Inko | Status |
|---|---|---|
| Saaras V4 | Turns speech into text | [Working](apps/api/src/sarvam/saaras.ts) |
| Sarvam 105B | Understands the request and picks the action | [Working](apps/api/src/sarvam/llm.ts) |
| Sarvam Prism | Double-checks the action before it's saved | [Working](apps/api/src/sarvam/prism.ts) |
| Bulbul V4 Flash | Speaks the reply | [Working](apps/api/src/sarvam/bulbul.ts) |
| Voice Agents | The in-app buddy call when you skip a workout | Planned |

## App screens

These are designs with sample data, not screenshots of a working app. See
[screens and flow](docs/design/DESIGN.md) for the full list and flowcharts.

![Design of Inko's ten app screens](docs/design/images/app-screens.png)

## Docs

Adding a doc? See [how we organise them](docs/README.md).

| Section | What's inside |
|---|---|
| [Plan](docs/plan/INKO_PLAN.md) | Overview, stages and costs, plus the [detailed build plan](docs/plan/INKO_BUILD_PLAN.md), the [login and deployment plan](docs/plan/LOGIN_AND_DEPLOY.md) the [plan for confirming emails](docs/plan/CONFIRM_EMAIL.md) and the [plan for a demo mode](docs/plan/DEMO_MODE.md) |
| [How we put Inko online](docs/guides/HOW_WE_DEPLOYED.md) | What we set up on Supabase and Cloudflare, and how to update it |
| [Turn on Google sign-in](docs/guides/TURN_ON_GOOGLE.md) | The steps for the live site, in order |
| [Design](docs/design/DESIGN.md) | App screens and flowcharts |
| [Sarvam](docs/sarvam/FLOW.md) | Flowcharts from speech to action, plus how we use [Saaras](docs/sarvam/SAARAS.md), [Sarvam 105B](docs/sarvam/SARVAM_105B.md) and [Prism](docs/sarvam/PRISM.md), and [how hands-free works](docs/sarvam/HANDS_FREE.md) |
| [Benchmarks](benchmarks/speech/README.md) | How well Saaras and Dictate hear gym sentences in bad recordings |
