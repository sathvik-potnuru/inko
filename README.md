# inko
Inko: a voice-first gym tracker and buddy that speaks your language.


Built for the Sarvam Year-End Hackathon, Resolution 02: Hit the Gym.

## Status

The server can hear and understand one command. It takes a voice clip or typed
text, turns speech into words with Saaras V4, and uses Sarvam 105B to choose an
action such as "add 1 set of bench, 60 kg, 8 reps". Our own code then checks the
answer: a number that wasn't in the sentence is never accepted.

The app is a manual tracker for now: add, edit, delete, repeat and undo sets, set
goals, and see a calendar and streak. It saves on the device. Its black and ivory
colours follow the phone's light or dark setting, or
the choice made under Goals > Appearance. The web version can
be installed and works offline. Voice isn't connected to the app yet, and the
database and spoken replies are not built.

The app has been tested in a browser. Its Android and iPhone bundles build, but it
still needs a try on real phones.

On our 40 test sentences in Hindi, English and Hinglish, the last run got 39
right, with none that would have saved wrong data. Understanding took about 0.4
seconds. We used these sentences to improve the instructions, so expect a
somewhat lower score on new ones.

Known issue: in our computer-voice test, Hindi "saath" (60) was heard as "saat"
(7). We still need to test this with real voices.

## Tech stack

| Part | Choice |
|---|---|
| App | Expo (React Native) and TypeScript |
| Backend | Hono on Cloudflare Workers |
| Database and login | Supabase (not set up yet) |
| Web link | Cloudflare |
| Android APK | Expo EAS |

The backend stays on Workers instead of moving into Supabase, because the voice
code already runs there.

## Run the app

Run `npm install` once, then:

- **On a phone:** `npm run dev:app`, then scan the code with Expo Go. The phone and
  laptop must be on the same Wi-Fi.
- **In a browser:** `npm run web -w @inko/mobile`
- **The website, with the app inside it:** `npm run dev:site`, then open
  http://localhost:8791

## Share it

**Web link.** Run `npx wrangler login` once, then `npm run deploy -w @inko/site`.
This puts the website and the app online. It has no server code and never calls
Sarvam, so it can't spend credits. On a phone, open `/app/` and choose "Add to Home
Screen".

**Android APK.** In `apps/mobile`, run `npx eas-cli login`, then `npx eas-cli init`
and add the project ID it gives you to `app.config.ts`. After that,
`npx eas-cli build --platform android --profile preview` returns a download link.

## Run the server

Needs Node.js 22.19 or newer and a Sarvam API key.

1. `npm install`
2. Copy `apps/api/.env.example` to `apps/api/.env` and add your key.
3. `npm run dev:api`
4. Open http://localhost:8790, tap **Speak** and say a set, or type it.

This voice test page uses the same route the app will use. Without a key it
still records and reaches the server, then says the key is missing.

`npm run check` runs the type checks and tests. It needs no key. `npm run eval`
sends the 40 test sentences to the real Sarvam API and uses a few credits.

Don't put this voice server online yet. It has no login or daily limits, so anyone with
the link could spend the credits.

## Sarvam products

| Product | Job in Inko | Status |
|---|---|---|
| Saaras V4 | Turns speech into text | [Working](apps/api/src/sarvam/saaras.ts) |
| Sarvam 105B | Understands the request and picks the action | [Working](apps/api/src/sarvam/llm.ts) |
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

- [Features and priorities](INKO_FEATURES.md)
- [Languages, and how to approve one](INKO_LANGUAGES.md)
- [Plan overview](INKO_PLAN.md)
- [Detailed build plan](INKO_BUILD_PLAN.md)
