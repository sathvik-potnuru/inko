# inko
Inko: a voice-first gym tracker and buddy that speaks your language.


Built for the Sarvam Year-End Hackathon, Resolution 02: Hit the Gym.

## Status

**App (branch `core-application`):** the touch version works on web and Android.
It covers workouts with sets, ticks and a rest timer, routines, the exercise
library, workout summaries with PRs, exercise history with charts, a calendar
and stats. Numbers are entered with Inko's own keypad. Data is kept in SQLite on
the phone and copied to Supabase when online, once Supabase keys are added. New
installs start with three routines: Push 1, Pull 1 and Legs. Voice comes next. Decisions and the "later" list are
in [CONTEXT.md](CONTEXT.md).

**Server:** takes a voice clip, sends it to Saaras V4 and returns the text, in
about 0.4 seconds.

Known issue: in our computer-voice test, Hindi "saath" (60) was heard as "saat"
(7). We still need to test this with real voices.

## Run the app

To put it online with your own Supabase, Cloudflare and Expo accounts (web
link, Android APK), follow [LAUNCH.md](LAUNCH.md).

Needs Node.js 22.19 or newer.

1. `npm install`
2. `npm run dev:web` opens the app in the browser at http://localhost:8081.
   Or run `npm run dev:mobile` and scan the QR code with Expo Go on Android.

Without Supabase keys the app keeps everything in SQLite on the device, which
is fine for trying it out. To also copy data to Supabase:

1. Create a Supabase project. In Authentication > Sign In / Providers, turn on
   **Allow anonymous sign-ins**.
2. Run `supabase/migrations/20261226000000_core_app.sql` in the SQL editor.
3. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and fill in the
   project URL and the **publishable (anon)** key. Never the secret key.

## Run the server

Needs Node.js 22.19 or newer and a Sarvam API key.

1. `npm install`
2. Copy `apps/api/.env.example` to `apps/api/.env` and add your key.
3. `npm run dev:api`
4. Open http://localhost:8790, tap **Speak** and say a set.

This voice test page uses the same route the app will use. Without a key it
still records and reaches the server, then says the key is missing.

`npm run check` runs the type checks and tests for the server and the app. It needs no key.

Don't put the server online yet. It has no login or daily limits, so anyone with
the link could spend the credits.

## Sarvam products

| Product | Job in Inko | Status |
|---|---|---|
| Saaras V4 | Turns speech into text | [Working](apps/api/src/sarvam/saaras.ts) |
| Sarvam 105B | Understands the request and picks the action | Planned |
| Bulbul | Speaks the reply | Planned |
| Voice Agents | The in-app buddy call when you skip a workout | Planned |

## App screens

These are designs with sample data, not screenshots of a working app.

![Design of Inko's ten app screens](docs/images/app-screens.png)

| Screen | What it does | When |
|---|---|---|
| Welcome | Name, microphone permission, one practice sentence | Baseline |
| Today | Goal progress, today's sets, large mic button | Baseline |
| Listening | Shows that Inko is hearing you | Baseline |
| Inko replies | Your words, the saved set and Inko's reply | Baseline |
| Edit a set | Fix or delete a set by touch | Baseline |
| Goals | Today's and this week's goals | Baseline |
| Progress | PRs and the overload graph | After baseline |
| Group | Which friends trained today | After baseline |
| Inko is calling | Accept or decline the in-app buddy call | After baseline |
| On the call | A spoken chat about why you skipped | After baseline |

## How the app works

![Flowchart of how Inko works](docs/images/app-flow.png)

The main voice flow:

```mermaid
flowchart TD
    open([Open Inko]) --> first{First time?}
    first -- Yes --> welcome[Welcome] --> today[Today screen]
    first -- No --> today
    today --> mic[Tap mic and speak]
    today --> typed[Or type it]
    today --> touch[Or edit by touch]
    mic --> saaras[Saaras V4: speech to text]
    saaras --> heard{Heard you?}
    heard -- No --> again["Phir se bolo"] --> mic
    heard -- Yes --> llm[Sarvam 105B: picks the action]
    typed --> llm
    llm --> clear{Is it clear?}
    clear -- No --> ask[Inko asks once] --> mic
    clear -- Yes --> action[Log sets, fix last, undo last, set goal or summary]
    action --> code[Our own code checks and saves]
    touch --> code
    code --> screen[Screen updates first]
    screen --> bulbul[Bulbul V4 speaks the reply]
    bulbul --> today
```

The buddy call, which comes after the baseline:

```mermaid
flowchart TD
    check[7 PM check] --> risk{Goal at risk and no workout today?}
    risk -- No --> none[No call]
    risk -- Yes --> ring[Inko is calling]
    ring --> accept{Accept?}
    accept -- No --> message[Leaves a message on Today]
    accept -- Yes --> talk[Talk with Inko] --> save[Save the reason and new plan]
```

The AI suggests an action. Our own code decides what gets saved.

## Docs

- [Plan overview](INKO_PLAN.md)
- [Detailed build plan](INKO_BUILD_PLAN.md)
