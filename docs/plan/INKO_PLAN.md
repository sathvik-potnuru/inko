# Inko: full plan

Written 25 Dec 2026. Submissions close at **12 AM IST on 30 Dec**, the midnight between 29 and 30 Dec.

**What Inko is:** a gym tracker you talk to. You say your set, Inko saves it and says it back. Because it knows your goal, it also notices when you skip and "calls" you inside the app to ask why.

**Track:** Resolution 02, Hit the Gym.

This is the overview. Tables, formats, screens and task lists are in `INKO_BUILD_PLAN.md`.

---

# Part 1: The whole plan

## Stages

| Stage | What gets built | Needs first | Target |
|---|---|---|---|
| 0. Setup | Accounts, keys, project skeleton, speed check of the Sarvam APIs | Your Sarvam key | 25 Dec night |
| 1. Baseline | Log, correct and undo by voice, goals, spoken summary, web + Android | Stage 0 | 26 Dec |
| 2. Progress | PRs, progressive overload graph, next-weight suggestion, weekly insights | Stage 1 data | 27 Dec |
| 3. Friends | Groups by invite code, "trained today", leaderboard | Stage 1 login | 27 Dec |
| 4. The buddy | Inko spots a missed goal and gives you a simulated call in the app | Stage 1 goals and actions | 28 Dec |
| 5. If time allows | Meal photo calories, hands-free workout mode, home screen widget | Stage 1 | 28 to 29 Dec |
| 6. Finish | README, demo video, bug fixes, submission | All of the above | 29 Dec, no new features after 6 PM |

Stages 2 and 3 don't depend on each other, so two people can do them at the same time.

**If we fall behind, cut in this order:** stage 5, then the leaderboard, then weekly insights. Keep the baseline and the call.

**After the hackathon:** steps, water, protein and body weight, family plans, music sharing, earbud gestures, a Siri shortcut, Cowork.

## Sarvam products and their jobs

| Product | Job in Inko | Stage |
|---|---|---|
| Saaras V4 | Turns speech into text | 1 |
| Sarvam 105B | Understands the request and picks the action; writes summaries and insights | 1, 2 |
| Bulbul V4 Flash | Speaks the reply | 1 |
| Sarvam Prism | Picks the right exercise from a list when the name is unclear | 1, only if testing shows we need it |
| Voice Agents | The "why did you skip?" call | 4 |
| Token Factory (a vision model) | Estimates calories from a meal photo | 5 |

## Languages

- Full voice loop: Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia and English, plus mixes such as Hinglish.
- Saaras can hear more languages than this, but 105B and Bulbul are documented for these.
- We only claim a language after someone who speaks it has tested it.

## The buddy call in stage 4: simulated, inside the app

It looks and feels like a phone call, but no phone network is involved. No phone number, KYC or phone charges.

**What the user sees**

1. **A nudge:** a notification says "Inko is calling". Tapping it opens the call screen.
2. **Ringing:** full screen, Inko's picture, ringtone, vibration, Accept and Decline.
3. **On the call:** timer, mute, end button and live text. It's a real spoken conversation: Inko asks why you skipped, listens and suggests a small next step.
4. **After:** the reason and any new plan are saved. Declining just leaves a short message on the Today screen.

**How it works**

- **When it rings:** the app schedules the notification on the phone itself, and cancels it once you log a workout. No push server needed.
- **The conversation:** Sarvam's Voice Agents SDK, connected through our server so the Sarvam key never sits in the app.
- **What Inko can do on a call:** use the same server actions as the baseline, so "add 4 sets" or "move my goal to tomorrow" works there too.
- **For the demo:** a "Call me now" button, so judges don't have to wait for a missed workout.

**Limits**

- With the app closed you get a notification, not a ringing full screen. Real ringing over the lock screen needs extra native work on each phone type.
- On the web version it rings only while the page is open.
- The SDK needs our own code for microphone and speaker on Android, so the call needs an installed build, not Expo Go. On the web, the SDK handles audio itself.

**Fallback:** if the SDK gives trouble, keep the same call screen and run the talking through the baseline's Saaras, 105B and Bulbul steps, one turn at a time.

## Cost, from 1,000 credits (₹1 each)

| Item | Estimate |
|---|---|
| One voice command | about ₹0.20 (5 s of speech, one 105B request, a 50-character reply) |
| 1,000 voice commands | about ₹200 |
| One in-app call | ₹3.50 per started minute |

Taxes are extra. The web link is public, so each user and the whole app get a daily limit. Otherwise a stranger could use up the credits.

## Leaderboard habits (10% of the score)

- Push at least one real commit every day, 25 to 29 Dec.
- Keep the repo public and never commit a key.
- Send the update form when the baseline works. Reviews take about 3 hours and pause from 12 AM to 8 AM.
- Watch Discord for the final submission form and the team form.

---

# Part 2: The baseline

## What must work

| You say | Inko does | Inko replies (example) |
|---|---|---|
| "Mera goal 5 sets of squats hai" | Saves today's goal | "Goal set. Squats, 5 sets." |
| "Bench 60 kilo, 8 reps ho gaye" | Adds 1 set | "Bench, 60 kilo, 8 reps. Set 1." |
| "4 sets of squats kiya, add kardo" | Adds 4 sets | "Squats, 4 of 5. Reps kitne the?" |
| "Sirf 4 sets kiye" with 2 logged | Brings the day's total to 4 | "Squats, 4 of 5." |
| "Nahi, 10 reps the" | Fixes the last entry | "Theek hai, 10 reps." |
| "Last wala hata do" | Undoes the last command | "Hata diya. Squats, 2 of 5." |
| "Hafte mein 4 din gym jaana hai" | Saves a weekly goal | "Goal set. 4 days a week." |
| "Aaj ka workout summarize kardo" | Sums up the day | A short spoken summary |

**Not in the baseline:** wake word, groups, graphs, calls, meals, widget, iPhone app build. iPhone users can open the web version.

## Rules

1. Save first, then say it back. Ask first only when the exercise is unclear.
2. Reps and weight can be missing. Save anyway and ask at most one follow-up.
3. "Sirf" or "total" means the day's total. Anything else adds to it. If the new total is lower than what's logged, ask.
4. No start or end button. The first set of the day starts the workout.
5. Inko replies in the language you used.
6. Everything can also be edited by touch, in case voice fails.

## How a command travels

```
Phone or web app
   | audio clip, up to 30 seconds
   v
Inko server
   1. Check login and daily limit
   2. Saaras V4       -> text
   3. Sarvam 105B     -> action + details
   4. Our own code    -> check, save, work out totals
   5. Send the result -> screen updates now
   6. Bulbul V4 Flash -> spoken reply streams in after
```

- **Saaras:** mixed-language mode, automatic language detection, and up to 50 exercise names as hints.
- **105B:** its "thinking" is on by default and adds delay, so we turn it off. We also test `sarvam-105b-conversations`, which is tuned for live chat, and keep whichever is more accurate at a good speed.
- **Totals always come from the database**, never from the model, so Inko can't say a wrong count.
- **Replies:** simple confirmations are fixed sentences filled in by code, which saves a second model request. 105B writes only summaries and replies in languages we have no sentences for.
- **Retries:** each command has its own ID, so a retry on bad gym Wi-Fi can't log a set twice.

## Actions

| Action | Details it carries |
|---|---|
| `log_sets` | exercise, sets, reps?, weight_kg?, add or day_total |
| `fix_last` | whichever of exercise, sets, reps, weight_kg changed |
| `undo_last` | none |
| `set_goal` | sets of an exercise today, or gym days per week |
| `get_summary` | today or this week |
| `ask_user` | one short question |

A new feature later means a new action, its code and a screen. For example, `log_meal` or `log_water`.

## Data

| Table | Holds |
|---|---|
| `profiles` | name, language, time zone |
| `exercises` | standard name, other names ("bench", "chest press"), muscle group |
| `commands` | what was said, chosen action, reply, time taken by each step |
| `workouts` | one per person per day |
| `sets` | exercise, reps?, weight?, which command created it, removed or not |
| `goals` | type, exercise?, target, start and end dates |

Undo works because every set remembers the command that created it. Weekly goals and workout dates exist from day one because the buddy needs them. Audio isn't stored after it's transcribed.

## Server endpoints

| Endpoint | Purpose |
|---|---|
| `POST /v1/commands` | Send audio or typed text, get back the text, action, reply and updated day |
| `GET /v1/commands/:id/speech` | Spoken reply, through a short-lived link |
| `GET /v1/today` | Today's sets and goals |
| `PATCH` / `DELETE /v1/sets/:id` | Edit by touch |
| `GET` / `POST /v1/goals` | View and set goals |

## Screens

1. **Today:** goal progress, today's sets, the conversation, and a large mic button, following your friend's design.
2. **Edit set:** a small sheet to change or delete a set.
3. **Goals:** today's and this week's.
4. **First open:** name, microphone permission, one practice sentence. No sign-up form.

## Folder structure

```
inko/
  apps/mobile/        Expo app: Android, iPhone, web
  apps/api/           server
    src/actions/      one file per action
    src/sarvam/       Saaras, 105B, Bulbul
  packages/shared/    types and exercise list used by both
  supabase/           database tables
  evals/              test sentences and clips
```

---

# Part 3: Dependencies

## Accounts

| Account | For | Cost | When |
|---|---|---|---|
| Sarvam (Indus) | API key and credits | 1,000 credits given | Now |
| Supabase | Database and login | Free plan | Now |
| Cloudflare | Hosts the server and web app | Free plan | Now |
| Expo | Builds the Android app | Free plan, up to 15 Android builds | Now |
| Apple Developer | Installing a real iPhone build | Paid, yearly | Skip for the hackathon |

## On your laptop

| Tool | Status |
|---|---|
| Node.js | You have 22.16. Cloudflare's tool needs **22.19 or newer**, so this needs an update |
| npm, git, Docker | Installed |
| Java 17 | Installed. Only needed if we build Android locally |
| Android Studio | Not needed. Expo builds in the cloud and we test on a real phone |

## App packages

Expo SDK 58 decides the React and React Native versions, so these are installed with `npx expo install`. Taking the newest of each separately would give a mismatch.

| Package | Version | For |
|---|---|---|
| `expo` | 58.1.5 | App framework |
| `react-native` / `react` | 0.88.2 / 19.3.0 | Set by Expo 58 |
| `expo-router` | ~58.1.2 | Screens and navigation |
| `expo-audio` | ~58.0.12 | Record and play sound |
| `expo-haptics` | ~58.0.8 | Vibrate on tap |
| `@supabase/supabase-js` | 2.121.0 | Login |
| `@react-native-async-storage/async-storage` | 2.2.0 | Stay logged in |
| `@tanstack/react-query` | 5.108.9 | Load and refresh data |

## Server packages

| Package | Version | For |
|---|---|---|
| `hono` | 5.0.5 | Server framework |
| `zod` | 4.6.7 | Checks what the model returns |
| `@supabase/supabase-js` | 2.121.0 | Database access |
| `wrangler` | 4.177.0 | Runs and deploys to Cloudflare |

We call Sarvam with plain web requests, so no Sarvam package is needed on the server.

## Developer packages

`typescript` 7.1.2, `vitest` 5.1.2 (tests), `supabase` 3.8.0 (database changes), `eas-cli` 28.5.0 (Android builds).

## Added in later stages

| Stage | Package |
|---|---|
| 2 | `react-native-gifted-charts`, `react-native-svg` for graphs |
| 4 | `@sarvam/voice-agents-sdk` (0.0.42) for the conversation; `react-native-audio-api` for its sound on Android; `expo-notifications` for the "Inko is calling" alert |
| 5 | `expo-image-picker` for meal photos; `expo-widgets` for the widget |

## Secret keys

Kept in a local `.env` file and in Cloudflare's secret storage. Never in the app or the repo.

`SARVAM_API_KEY`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SPEECH_LINK_SECRET`. Stage 4 adds four more, listed in the build plan.

---

# Part 4: Building and checking the baseline

## Build order

| # | Step | Depends on | Done when |
|---|---|---|---|
| 1 | Time Saaras, 105B and Bulbul on real clips | Sarvam key | We know the seconds for each step |
| 2 | Project skeleton, shared types, exercise list | none | App and server both start |
| 3 | Database tables and guest login | 2, Supabase | A new user can save a set |
| 4 | Actions, tested with typed sentences | 3 | Every row in "What must work" passes as text |
| 5 | Add Saaras and Bulbul | 1, 4 | A voice clip saves a set and gets a spoken reply |
| 6 | Today screen and mic button | 2; joins with 5 | Works by voice in a browser |
| 7 | Editing, goals, error messages | 6 | A failed command never loses data silently |
| 8 | Daily limits, web deploy, Android app | 7 | A friend can use it from the link and the APK |

Steps 1 and 2 can run side by side. So can 4 and the visual part of 6.

## Tests

- **Rules:** automatic tests for totals, goals, undo, day changes and repeated requests.
- **Understanding:** 40 typed sentences in Hindi, English and Hinglish, each with the expected action. Target: 36 correct, and no wrong numbers saved. 40 fits inside 105B's limit of 60 requests a minute.
- **Hearing:** about 20 clips recorded by you and your friends, some with gym noise.
- **Speed:** target under 3 seconds from the end of speech to the set on screen. This is a goal; step 1 tells us if it's realistic.
- **Real devices:** one Android phone, Chrome, and Safari on an iPhone.

## Risks

| Risk | Plan |
|---|---|
| Too slow | Shorter clips first, then live streaming to Saaras |
| Gym noise or other people talking | Hold the phone close, exercise name hints, show the text, easy undo |
| Browser blocks the spoken reply, mainly on iPhone | Start audio from the mic tap; always show the reply as text |
| Browser recordings use a different format (WebM) | Saaras lists it as supported; test it in step 1 |
| Cloudflare's free plan allows 10 ms of processing per request (waiting on Sarvam isn't counted) | Pass audio straight through; if it's still too tight, use the paid plan or another host |
| Public link drains credits | Daily limits per user and overall |
| The Voice Agents SDK is still an early version (0.0.42) | Try a bare test call on 27 Dec; if it fails, use the fallback in the buddy call section |

## Open questions

1. Is your Sarvam key ready, with the 1,000 credits showing?
2. Which phones do you have?
3. How many people are building, and what does each person like doing?
4. Which languages can you test yourselves?
