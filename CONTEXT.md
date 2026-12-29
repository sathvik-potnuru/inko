# Inko: working context

The decisions the team has made, the tech stack, and what we've agreed to build
later. Read this before changing the app. If a decision changes, update this
file in the same commit.

Last updated 29 Dec 2026 (accounts, voice settings, double-check with Prism, injuries, set goals, hands-free, new look, exercise figures, custom exercises, sign-in pages, website layout, gym floor, warm-up, calisthenics, workout scene, photos after a workout, goals from a photo or PDF, spaces for friends and family, posts in spaces, today's suggestion, forgot password, Google sign-in on the website, "repeat", goals and questions by voice, the week in a space, body and food, meals, body reports and machines from a photo, routines by voice, demo mode, guide with tips, themes and your own colours, fonts, page protection, two-way sync, IndexedDB on the website). Branch: `web-indexeddb`.

---

## What we're building now

A gym tracker that **works like Hevy and doesn't look like it**: workout
sessions, routines, sets, rest timer, exercise history, PRs, calendar and
stats. It has light and dark themes in Inko's own black, white, ivory and bronze,
and people can choose another theme or their own colours.

**Read [skills.md](skills.md) before changing any screen.** It holds the design rules.

We built the **touch version first**. Voice fills in the same set rows that
touch does.

---

## Tech stack

| Part | Tool | Job |
|---|---|---|
| App | Expo (React Native) + TypeScript, Expo Router | One codebase for Android and web |
| Offline database | SQLite in the installed app (`expo-sqlite`), IndexedDB on the website (both in `apps/mobile/src/db`) | Holds workouts, routines, the workout in progress and the sync queue; works with no internet |
| App state | Zustand (`apps/mobile/src/store.ts`) | What the screens read; loaded from the database at start and written back on every change |
| Backend for Sarvam | Hono on Cloudflare Workers (`apps/api`) | Checks the login and daily limits, holds the Sarvam key, turns speech into text, picks the action, speaks the reply, and reads uploaded plans and photos |
| Database and login | Supabase (Postgres + Auth) | Email accounts and guests; keeps a copy of every workout and routine |
| Shared code | `packages/shared` | Exercise list and the types the app and server both use |
| Sharing the web app | Cloudflare (static export of the Expo web build) | A link anyone can open |
| Sharing the Android app | Expo EAS Build | An APK file to install |

### How data moves

```
Screens <-> Zustand store <-> SQLite (app) or IndexedDB (website)   <- source of truth, works offline
                  ^
                  |  when online, in the background: send first, then get changes
   v
Supabase (save_workout / save_routine functions, row-level security)
   ^
   |  later: the Hono server reads it for the buddy call
Hono on Cloudflare  ->  Sarvam (Saaras, 105B, Prism, Bulbul, Vision)
```

- **The database on the device is the source of truth.** The app works with no
  internet at the gym and never waits for the network. It's SQLite in the installed
  app, with the same tables as Supabase, and IndexedDB on the website (14).
- **Supabase keeps a copy.** Each change goes into a queue that is sent when
  the app is online and Supabase keys are set. Without keys, the app runs
  fully on the phone. That's how it runs until the Supabase account exists.
- **Other devices' changes come back** when the app opens, when you return to it,
  when the internet is back, and every minute (`apps/mobile/src/lib/pull.ts`).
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
| 2 | Where data lives | **On the device** first (SQLite in the installed app, IndexedDB on the website), then copied to Supabase when online, and changes from the person's other devices come back (58). The app writes to Supabase directly. Hono handles only Sarvam. |
| 3 | Login | **Google (website only for now), email and password, or continue as guest** (Supabase Auth). The Google button shows only when the Supabase project has Google on. Adding Google to an account that has a password ends that password and its logins and turns off sharing in spaces, because emails aren't confirmed and a stranger may have made the account (`..._google_accounts.sql`, `src/lib/google.ts`). **Delete my account** removes the user itself with their email, not only their rows. The database function `delete_my_account` does it, so the app needs no secret key. A guest who creates an account keeps the same user ID and workouts. Removing the app or clearing the browser loses a guest's data. Signing in downloads everything once; after that, devices keep up with each other (55). **"Forgot password?"** (`src/app/reset.tsx`) is built but shows only when `EXPO_PUBLIC_EMAIL_READY` is 1, which needs an email service (LAUNCH.md). Its link opens the website, the answer never tells whether an email has an account, and a new password signs every phone out. |
| 4 | Build order | Touch first, voice after. |
| 5 | Features | Hevy's core features: routines, rest timer, workout summary, exercise history, PRs, calendar, stats. |
| 6 | Theme | Dark, light or auto (follows the phone), chosen in Me. **Dark**: black with ivory `#F2E2C0`. **Light**: white and ivory with bronze `#6B5524`. The accent is for the main action, the current set and charts. **Green** is a small signal for done or better, never a large area. These are the default; people can choose others (56). |
| 7 | Week and day | Weeks start Monday. A day ends at 4 AM, so a late-night workout counts as one day. The **streak** counts weeks in a row that met the weekly goal. It's shown at 0 too, with how many days start one. |
| 8 | Units | Saved in kg. The app shows kg or lb, chosen in Me. |
| 9 | Estimated max | weight × (1 + reps / 30), only for 12 reps or fewer, always labelled "estimated". |
| 10 | PRs | Heaviest weight, best estimated max, best set volume (weight × reps), and most reps. Warm-up sets don't count. |
| 11 | Exercises | 123 built-in ones (`packages/shared/src/exercises.ts`), plus **the person's own**: name, muscle, equipment, and what to count. Theirs have ids starting `custom_`, sync with the profile, and are hidden rather than deleted, so past workouts keep their names. **Voice doesn't know them yet**, so they're logged by touch. Never change an id once sets are saved against it. Saaras takes only **50 hint words**, so the workout's exercises are sent first, then "Bench", then the names in `ALWAYS_HINTED` (`apps/api/src/sarvam/saaras.ts`). **Treadmill and Cycling** are their own group, Cardio. They're typed and shown in minutes and saved in seconds. Voice can't log time yet, so neither 105B question lists them: a longer list made it misread other sets (`VOICE_EXERCISES`). **Search** (`src/lib/search.ts`) ignores spaces, hyphens and plurals, knows "abs", and forgives a spelling mistake when nothing else fits. |
| 12 | Entering numbers | Like Hevy: weight, reps and time are tap targets that open Inko's own keypad (digits, ± step of 2.5 kg / 5 lb / 1 rep, Next). No phone keyboard. An empty number shows faintly what ticking the set will save: its goal, then last time's, then **today's weight from the set before** (`src/lib/nextSet.ts`). Reps aren't copied from the set before, and a warm-up or drop set never passes its weight on. |
| 13 | Sample routines | New installs start with **Push 1**, **Pull 1** and **Legs** (`src/lib/sampleRoutines.ts`). Reps are set, weights are left empty, **rest is 30 s between sets**. Deleted ones don't come back. **Calisthenics** is offered on Train and added only when tapped. The default rest for new exercises (Me) stays 1:30. |
<<<<<<< HEAD
| 14 | Web storage | The website keeps its data in **IndexedDB** (`src/db/idb.ts`), because SQLite in a browser opens in only one tab. `src/db/storage.ts` lists what both databases can do, and Metro picks `open.ts` or `open.web.ts`. **Data from before is moved once**: copied, read back and compared, and only then used. The SQLite file stays as a spare until the person logs out or changes account. If an old tab still holds it, Inko asks to close that tab and never starts empty. **Several tabs work together** (`src/lib/tabs.web.ts`): each change shows in the others, only one tab at a time talks to Supabase, and signing in or out reloads the others. If two tabs change the same thing at the same moment, the last one saved wins. Going back to a version with SQLite would show the data from before the move, so fix forward. The COOP/COEP headers in `metro.config.js` and `public/_headers` are still needed for the move. |
| 15 | Web layout | **The website isn't the phone app.** In a browser every page uses the whole window (up to 1440 px, but Me fills any width): a menu on the left, a top bar with exercise search (`/`), and cards in a 12-column grid. The menu shows only icons from 768 px. Below that, in a phone's browser, the five pages are **icons at the bottom** (`hasBottomBar` in `src/lib/layout.ts`), except on pages with their own buttons there. The installed app keeps its own layout with bottom tabs. `src/lib/layout.ts` decides, `components/web` holds the frame, grid and the website's Home, and both share the same routes and data. **Welcome, sign in and create account** have the gym picture on the left and the form on the right from 768 px (`components/SignInFrame.tsx`). `EXPO_PUBLIC_LAYOUT=app` shows the phone layout in a browser, for testing. |
=======
| 14 | Web storage | SQLite runs on web too (WebAssembly). It needs the COOP/COEP headers in `metro.config.js` and `public/_headers`. |
| 15 | Web layout | **The website isn't the phone app.** In a browser every page uses the whole window (up to 1440 px, but Me fills any width): a menu on the left, a top bar to search exercises or ask Inko (`/`), and cards in a 12-column grid. The menu shows only icons from 768 px. Below that, in a phone's browser, the five pages are **icons at the bottom** (`hasBottomBar` in `src/lib/layout.ts`), except on pages with their own buttons there. The installed app keeps its own layout with bottom tabs. `src/lib/layout.ts` decides, `components/web` holds the frame, grid and the website's Home, and both share the same routes and data. **Welcome, sign in and create account** have the gym picture on the left and the form on the right from 768 px (`components/SignInFrame.tsx`). `EXPO_PUBLIC_LAYOUT=app` shows the phone layout in a browser, for testing. |
>>>>>>> origin/main
| 16 | Confirmations | Inko's own pop-up (`components/Dialog.tsx`), never the browser's. It asks before cancelling a routine (always for a new one, only if changed for an existing one), deleting a routine, and discarding a workout. |
| 17 | Discard | A workout can be discarded from the page after the last exercise, from the shrunk bar above the tabs, or when Finish finds no ticked sets. |
| 18 | First start | A separate welcome screen asks for a name and weekly goal before Home opens. |
| 19 | Home views | Home's title ("inko") is a dropdown: **Home** (default) or **Community** (spaces for friends and family). The **sample people** (`src/lib/community.ts`) show only until they have a space, so made-up workouts never sit beside real ones. |
| 20 | Font | Noto Sans unless the person chooses another (56), through `components/Text.tsx`: plain and easy to read, and English, Hindi and Telugu match. Telugu text uses Noto Sans Telugu automatically. The other scripts in the welcome greeting use the phone's own font. Import Text and TextInput from there, not from react-native. |
| 21 | Hindi script | Inko's Hindi messages are written in Devanagari, not English letters. Gym words (workout, set, reps, goal), buttons, labels and exercise names stay in English. **Language** is chosen on the sign-in pages or in Me: English or 10 Indian languages. It changes the greeting, explanations and problems on the sign-in pages (`src/lib/signInText.ts`) and the praise after a workout (`src/lib/greetings.ts`), and stays on the phone. "Automatic" in Me means none is chosen: English on screen, and Inko answers in the language just spoken. **Voice replies** use the chosen language, or follow the language just spoken if none is chosen (`src/lib/voiceText.ts`, `moreVoiceText.ts`). The words in the eight languages after English, Hindi and Telugu still need checking by people who speak them. A sentence that could be in any language ("Bench 60 kilo, 8 reps") keeps the language of the reply before it. `test/i18n.test.ts` checks this: every reply exists in each language and in its own script, no Hindi or Telugu is spelled in English letters, and no Hindi, Marathi, Gujarati or Punjabi shows whether Inko is a man or a woman. |
| 22 | Our own look | No set tables (Set / Previous / kg / Reps / tick) and no Duration / Volume / Sets strip: that's how Hevy looks. Sets are plain rows with the unit beside each number and no column headings. The current one is larger. One exercise fills the screen (`components/SetRows.tsx`). |
| 23 | Finishing a set | A set needs its numbers first. If one is empty and there's none from last time, the Done button opens the keypad to ask for it. Pull-ups and dips can be done without a weight. |
| 24 | Spoken replies | Inko says each voice reply aloud with Bulbul V4 Flash. The app writes the words (`speech` in `src/lib/voice.ts`), because "60 kg × 8" is read as "times eight". Me has a switch to turn it off and a choice of a male or female voice, saved on the phone and not synced. Because of that choice, Inko's Hindi never uses "करता हूँ" or "करती हूँ". Tapping the mic silences Inko. Silent for the Undo button and when Sarvam can't be reached. Each language has its own two voices (`apps/api/src/sarvam/bulbul.ts`). Sarvam has no Punjabi voice that sounds like a woman, so that one borrows the Hindi voice. |
| 25 | Voice login and limits | Every voice request needs the person's Supabase token. **25 commands and 25 spoken replies a day** for each person (with one plan upload and 5 photos, about 16 Sarvam credits a day), 1,500 of each for everyone. **All of it together, plans included, stops at about 300 Sarvam credits a day** (`TOTAL_DAILY_CREDITS`), added up from the estimates in `apps/api/src/costs.ts`. **Everyone together also has a monthly limit** (`MONTHLY_LIMIT` 10,000 of each, `MONTHLY_PLAN_LIMIT` 200 files, `MONTHLY_PHOTO_LIMIT` 2,500 photos), so the Sarvam bill has a ceiling of about ₹4,500. All are in `wrangler.jsonc` and counted in a Cloudflare Durable Object. The day and month change at 4 AM in India. If a setting is missing, the server refuses everyone. |
| 26 | Logging out | Uploads first, then clears the phone. If something can't be uploaded, it asks. Guests have no log out button, because they couldn't get back in. |
| 27 | Injuries | Chosen in Me, or said during a workout ("I have a shoulder injury", also in Hindi and Telugu). Inko marks exercises that load that part and asks before adding one, with "Add anyway". It never blocks, and it's general guidance, not medical advice (`src/lib/injuries.ts`). The list **stays on the phone**: not in Supabase, and it's cleared on log out. |
| 28 | Goals per set | A routine's numbers become each set's goal when the workout starts, and a goal can be set or changed on any set. The goal is kept apart from what was done, so the workout, summary and history show both. Sets that were planned but skipped count as not reached (`goalSets`). |
| 29 | Hands-free | A labelled button beside the mic in a workout (it shrinks while resting or listening), and "Start hands-free" on Home. A switch on the sign-in pages asks for the microphone and makes every workout open hands-free. Turning hands-free off in a workout turns that off too. The mic never listens on the sign-in pages. Inko listens, notices when you stop talking, answers, then listens again (`src/lib/speechGate.ts`). It uses the earphones' mic if there is one and keeps the screen on. **While it's on, the workout shows the exercise large enough to read from the bench** (`components/GlanceView.tsx`): the figure, "Set 2 of 3" and its numbers, or the rest left. "Show sets" goes back to the rows. Inko says the next exercise's name when the page turns by itself. It turns off in the background, when you say "stop listening", when the daily limit is reached, or after 4 clips in a row that weren't a set. |
| 30 | Look | Set out in `skills.md`: one bold thing per screen, few cards, plain rows, a normal tab bar. |
| 31 | Moving in a workout | **A row of exercise names at the top to tap, a Next button at the bottom, or a swipe to the left (next) or right (before)**, and past the last one to add an exercise (`components/SwipePages.tsx`). It was an up and down swipe, which clashed with scrolling and was hard to find. On a laptop the exercises are listed beside the sets, and ↑ ↓ change exercise. When a planned exercise is finished, Inko opens the next one **nobody has started**. Otherwise it stays on the exercise just done: after extra sets, after an exercise that wasn't in the routine, and when only started ones are left (`src/lib/workoutPages.ts`). |
| 32 | Two-month stats | The workout page and exercise page show estimated max, volume and best set for the last 60 days (`exerciseTrend` in `src/lib/stats.ts`). Warm-ups don't count. |
| 33 | Opening on Home | Home opens with Inko in the promo video's gym: a frame from the video (`assets/gym.jpg`), the ball bouncing on the barbell and becoming the dot on the "i". Then "inko" moves to the top left corner as the page's title, with the arrow that opens Home / Community, and the picture closes. 2.3 seconds, once per app start (`components/InkoIntro.tsx`). On the website "inko" stays on the bar beside the greeting. In the app, Home stays bare: no nudge, no recent workouts (they're in Progress). |
| 34 | Equipment icons | Exercises show the equipment they use, drawn in steel, rubber and bronze like the video's barbell, with the muscle group's colour as the stripe or padding, not a letter (`components/EquipmentIcon.tsx`). A new exercise needs a line in `src/lib/equipment.ts`; a test checks it. |
| 35 | How to do it | Pointing at an exercise's picture shows a small figure doing it; tapping the picture opens it larger, because phones have no pointer. It's also on the exercise page. The working muscle is in its colour. Each built-in exercise needs a start and end pose and a short cue in `src/lib/moves.ts`; a test checks it. General guidance, not coaching. |
| 36 | The gym on Train | A small gym drawn as an SVG, seen from above at an angle (`components/GymFloor.tsx`, places in `src/lib/gymFloor.ts`). Choosing a routine lights up what it uses. Tapping a piece opens its page: how to use it, what it's good for, and its exercises (`src/lib/equipmentGuide.ts`). A new kind of equipment needs a place; a test checks it. |
| 37 | Warm-up | Starting a workout asks "Did you warm up?". "Show me how" gives up to five easy moves for that routine, one at a time, without any that load an injury (`src/lib/warmup.ts`). They aren't saved as sets. The mic button on Home and resuming don't ask. |
| 38 | Workout scene | In the app and in narrow windows, the exercise's figure is large at the top of its page, with a ring for the sets done in the whole workout (`components/WorkoutScene.tsx`). It does two repetitions and rests; tapping plays them again. It fades into black in dark, and is a dark picture with round corners in light. It takes only the height the sets leave, down to 110 px, so **every set shows** when there's room. On a small phone the next set is at least partly visible. Custom exercises show their equipment. A laptop keeps the smaller figure beside the name. |
| 39 | Photos and posts | A finished workout's page has "Share it": up to 4 photos and a caption, posted to Community. **The people who see the workout in a space see its post too, and nobody else** (`src/lib/posts.ts`, `..._posts.sql`): photos go to a private Supabase Storage bucket and are opened with the person's own login, never by a link. Turning sharing off, leaving or deleting hides them at once. Posts made before this stay on their device. Each post says whether it's shared. Photos are made smaller, which also removes their location. On a phone they're files in the app's folder (`src/lib/photos.ts`); in a browser they're in the database. One post per workout. **"Share to social media"** beside it is separate and posts nothing by itself (`components/SocialShare.tsx`): a phone's share sheet opens with the words and a picture of the workout, and a laptop shows WhatsApp, X, Save picture and Copy words. The picture is drawn in the browser over the person's first photo, and never holds notes, goals or injuries. The installed app shares only the words (and the photo on iPhone) for now. Deleting the workout or my data deletes them everywhere; logging out only clears the phone. |
| 40 | Goals from a photo or PDF | "Train with a plan" on Train opens a board: one card to **drop or choose a photo, PDF or Word file (.docx)**, and **six ready-made weeks** (`src/lib/readyPlans.ts`) that use no credits and work without the server. A ready-made week goes through the same check, with reps set and weights empty. They're general plans, not coaching. For an upload, the server (`POST /v1/plans`) checks the file, then **Sarvam Vision** (Document AI, Extract) reads it. The person **checks every line before it's used**, and a line Inko isn't sure about asks for an exercise instead of guessing. The day's numbers become set goals. A plan with days of the week follows them, others go in order, and one with weeks runs once (`todaysDay` in `src/lib/plan.ts`). The plan stays on the phone. Up to 10 pages and 10 MB, **1 file a day** each and 50 for everyone (`USER_PLAN_LIMIT`, `TOTAL_PLAN_LIMIT`), because a page costs about ₹1. **The app checks the size and counts the PDF's pages before anything is sent** (`src/lib/planFile.ts`), then shows them and asks "Read this PDF?" (a Word file has no fixed pages, so both sides estimate them, `packages/shared/src/docx.ts`), so a wrong or long document costs nothing. The server checks again. We don't keep the file; Sarvam keeps it for up to 8 days, and the page says so. |
| 41 | Spaces | Community has spaces for **close friends** and **family** (`src/lib/spaces.ts`, `..._spaces.sql`). Members see each other's workouts: name, time, exercises, sets, volume and best set. Also the photos and words of its post (39), and the days, weekly goal and streak of people who share (51). **Never** notes, set goals, injuries, body, food or unfinished sets. Joining needs a 12-character code; the owner can change it or remove someone, which also changes it. Only workouts finished after joining are shown, and "Share my workouts here" can be turned off in each space. Nothing is copied: the feed reads the synced workouts, so an edit or delete shows everywhere. The app can't read these tables, only call functions that check membership. Up to 30 people in a space and 10 spaces each. Needs Supabase and the internet. A guest who signs in to another account leaves their spaces; deleting my data leaves them too. Nobody is notified yet. |
| 42 | Double-check | After our own checks, Sarvam Prism scores how likely it is that we understood the set. Below 0.15, Inko asks instead of saving. Sets with no reps yet skip it, because Inko asks for the reps anyway. On by default, with a switch in Me, saved on the phone and not synced. If Prism is slow or down, the set is saved as usual. See `docs/sarvam/PRISM.md`. |
| 43 | Sets by voice without a name | "12 kilos, 8 reps" goes to **the exercise open on the screen**, and is always **the next set**. A finished set changes only if the person says so ("no", "sorry", "change", "65 kilo tha"), or if Inko just asked for a number. "One more set" means the exercise just finished, even if the app has moved on. If the weight is missing, Inko asks "How many kilos?" and ticks the set after the answer. It doesn't ask for exercises often done without a weight, or if the row or its goal has one. A number beside "kilos" is always the weight, and one beside "reps" is always the reps (`apps/api/src/actions/units.ts`). The app sends the open exercise as `open_exercise`. A named exercise always wins, plurals included ("lateral raises"), even if 105B picks another. "Set 2" is taken out when it's the next set's number, a weight said once holds for the sets after it ("60 kilo, 10, 8, 6"), and a weight with no unit is in the person's unit. The last set can also be corrected after the rest or from another page, because people often notice a mistake late. |
| 44 | Rest and moving by voice | "Skip rest", "30 seconds more", "15 seconds less", "start rest", "next exercise" and "previous exercise", in English, Hindi and Telugu. Our own rules read them right after Saaras, **without 105B** (`apps/api/src/actions/control.ts`), so they're quick and cheap. If the sentence names the rest, other words are fine ("No, start the rest for 35 seconds"). Otherwise every word must be one we know. A sentence with a set, an exercise, a "don't" or a question goes to 105B as before, so a set is never lost. "More rest" with no time means 15 seconds, like the button. If a sentence is about the timer but we can't read it, Inko says which words work (`hint`). They come back as `control`, not as an action: an older app would have undone the last set. |
| 45 | Wrong exercise, fixed by voice | "No, incline bench" moves **the last thing said by voice** to the right exercise and keeps its weight and reps, unless new ones are said. "Not this exercise" makes Inko ask which one, and for a minute a name alone is the answer. It works in English and all 10 Indian languages. "Galat, 65 kilo tha" changes only the weight, and "no, remove it" removes the set. A planned row gets its plan back, an exercise only voice added goes away, and one Undo reverses it all. A sentence with a word such as "no" or "change" gets a small 105B question of its own (`apps/api/src/sarvam/wrongExercise.ts`), so the main prompt and normal sets stay as they were. If the name isn't clear, Inko asks and never guesses. |
| 46 | Train today | Without a plan, Train suggests one saved routine and says why ("You last trained legs 9 days ago."). Fixed rules, not AI (`src/lib/today.ts`): the routine whose muscles rested longest, without exercises that load an injury. An uploaded plan always comes first and hides it. |
| 47 | "How am I doing?" | Asked in a workout, and always shown on Progress: days against the weekly goal, a new record, more volume than by this time last week, and a muscle not trained for 7 days or more. At most three sentences, in all 11 languages (`src/lib/history.ts`). "How are you doing?" and "How's it going?" get the same answer, in all 11 languages: they're one small mishearing away, and someone in a workout means their own (`apps/api/src/sarvam/freeQuestion.ts`). **Our own code counts and fixed sentences say it, without AI wording**, so a wrong number can't get through, it costs nothing extra and it works offline on Progress. |
| 48 | Questions about past workouts | "When did I last do this?", "What was my best squat last month?", "How many times did I train in December?", in English, Hindi and Telugu. Plain rules read them on the server (`apps/api/src/actions/ask.ts`), without 105B, and return what was asked, not an answer. **The app answers from the phone, so nobody's history is sent.** "This" is the exercise on the screen. A time we can't look up, such as "last year", goes to 105B as before. **If 105B then finds nothing to do and it sounds like a question**, one small question of its own sorts it the same way, in all 11 languages (`apps/api/src/sarvam/freeQuestion.ts`). A set never waits for it. |
| 49 | "Repeat" | "Same again", "repeat" or "ek aur same" logs the last finished set once more, also for times and the person's own exercises. Undo removes it. Rules read it, like the rest timer. "Same weight, 6 reps" is a new set and goes to 105B. |
| 50 | Goals by voice | "Hafte mein 4 din gym jaana hai" changes the weekly goal. "Mera goal 5 sets of squats hai" gives the exercise five rows in this workout, and never removes a finished set. Both can be undone, and "no, 10 reps" afterwards still means the last set. The Prism double-check doesn't cover goals yet. |
| 51 | The week in a space | Each space with two or more people shows who kept to their **own** weekly goal (`space_board`, `..._space_board.sql`): percent of the goal, then days, then streak. Days only, never weights. Only people who share are listed, and only workouts shared there count. |
| 52 | Body and food | Body weight, waist, body fat, muscle, calories, protein and water, one row a day (`src/app/log.tsx`, `src/lib/dayLog.ts`, `..._day_logs.sql`). **Private:** synced for its owner, deleted with the account, never in a space. Numbers are shown without saying if they're good or bad, and the protein goal is the person's own choice, kept on the phone. |
| 53 | Show or tell Inko | One page, `src/app/scan.tsx`, for four things: a **meal** (photo, voice or typed), a **body report** (photo), a **gym machine** (photo) and a **new routine** (voice or typed). Photos are read by **gemma4** on Sarvam's Token Factory (`apps/api/src/sarvam/photos.ts`), because Document AI only reads text. Routines are read by 105B. **Nothing is saved until the person has looked at it.** Meals are always estimates with a range, and Inko never says if food is good or bad. Only the day's totals are kept, not each meal. Report numbers are copied, never worked out, except muscle in kg, which becomes a percentage. A machine Inko isn't sure of is shown as "may be". A routine opens in the editor; an exercise that isn't recognised is named, not guessed, and a number nobody said is dropped. 5 photos a day each and 200 for everyone (`USER_PHOTO_LIMIT`, `TOTAL_PHOTO_LIMIT`), about ₹0.20 each; spoken meals and routines count as voice commands. We don't keep the photos. The pictures are our own SVGs (`components/ScanArt.tsx`). **How well gemma4 does on real photos isn't measured yet.** |
| 54 | Demo | **Try the demo** on Welcome, or the link `/demo`: a made-up person's gym with 8 weeks of workouts (`src/lib/sampleGym.ts`) and a guide with five things to try (`src/lib/guide.ts`, `components/Guide.tsx`). The guide is one small tip at a time that points at the real button and never blocks the app. It asks first, every tip has Skip, it never goes back by itself, and "Guide" at the top lists all steps to pick from. It's a **separate mode, before sign-in**: nothing is saved, uploaded or carried over (`src/lib/demoMode.ts`, `demo.ts`). On the website it never opens the real database; a refresh starts it again. Voice is real, with its own guest login and the usual limits. Account, spaces and sharing are hidden. A step is ticked when it was really done, never by tapping it. Anything new that saves, uploads or reaches other people must ask `isDemo()` first; `test/demo.test.ts` checks this. |
| 55 | Progress opens up | **Nothing on Progress is only a picture.** A muscle bar opens that muscle's page (sets now and in the 30 days before, sets per week, its exercises and whether they go up, its workouts), also at 0 sets. A calendar day opens its workout, a week's bar opens that week's workouts (one click with a mouse; a finger's first tap shows the number and the second opens it, and "See 3 workouts" beside it does the same), and the tiles for workouts and PRs open the full lists. An arrow shows which tiles can be tapped. Progress shows the last 3 workouts; **Past workouts** (`src/app/history/index.tsx`) has all of them by month, with a filter for each muscle. When this week is still empty, the chart starts on last week instead of "0 kg". "Your main lifts" shows one exercise for each muscle, done at least twice in two months. PRs from one exercise in one workout share a row. Exercises on a past workout, a muscle's page and "Your main lifts" have their picture, which shows how to do them (35). |
| 56 | Themes | **Me → Appearance** (`src/app/appearance.tsx`) has six ready-made themes (Inko, Dracula, Catppuccin, Nord, Gruvbox, Tokyo Night) and **your own colours**: accent, background and text. Light and dark are chosen apart. Tokyo Night is dark only. A person picks three colours and Inko works out the rest (`src/lib/themes.ts`); Inko's own two themes stay as they were chosen by hand. **No choice can make the app unreadable:** weak colours are moved towards black or white until they reach a contrast of 4.5 (7 for text on the page), and the page says so. A dark theme keeps a dark background. The codes on the page are always the colours in use, also when Inko had to change one. Green still means done and red still means danger. A colour is picked in a panel with a square, a hue bar, six swatches and a code. It shows in a sample there and is used when the panel closes, because a new theme redraws every screen. **Font** (Noto Sans, System, Inter, Nunito, Poppins, Lora), **font style** (light, normal, bold) and **font size** (90 to 120%) are on the same page and apply to both light and dark (`src/lib/lettering.ts`, `components/Text.tsx`). Indian scripts always use Noto, because the other fonts don't have the letters. A font is loaded only when chosen. The "inko" logo never changes. All of it stays on the phone, like light and dark, and through logging out. `test/themes.test.ts` checks every theme. |
| 57 | Who can open which page | **Someone who is in never sees Welcome, and someone who isn't sees only the sign-in pages and the demo.** Being in means having a name, so guests and the demo count. The lists are in `src/lib/routes.ts` and the root layout turns them into Expo Router's guards, so typed addresses, refresh and the back button follow them too. Logging out opens Welcome from any page. The account page stays open to guests, and to an account only with `?mode=again`, when its login ended. `/google` and `/reset` are always open, because people come back to them from Google or an email. A new page must be added to a list; `test/routes.test.ts` checks that. This only decides what's shown; row-level security protects the data. |
<<<<<<< HEAD
| 58 | Two devices | With an account, each device **sends its own changes first, then downloads what the others changed** (`src/lib/sync.ts`, `src/lib/pull.ts`). It asks for ids and times (`updated_at`), then downloads only what's new. What's still waiting to be sent is never replaced. Something missing from Supabase was deleted on another device, so it goes here too, except when the account has no profile or the login has ended. If two devices change the same routine or the same day's numbers, **the last one sent wins**. The person's own exercises are joined, so neither device erases the other's. **A workout in progress shows elsewhere only after Finish.** Injuries, the plan, the protein goal and voice settings stay on their device, and a post is listed under the person's own posts only where it was made. Guests have one device, so nothing is downloaded for them. |
=======
| 58 | Ask Inko | Questions about past workouts can be asked **outside a workout** too: in the website's search bar ("Search exercises or ask Inko") and on a card on Progress ("Ask Inko about your training"), typed or spoken. The answer opens in **one pop-up in the middle** (`AskHost` in `components/AskInko.tsx`): the main number, what and when it's about, a few more numbers, a chart, and the real workouts or sets, each of which opens its page. It knows ten kinds of question: what I did, when last, best, how many days, sets, volume, progress, records, the muscle that waited longest, and how it's going (`src/lib/askAnswer.ts`), for a day, a weekday, a week, a month, a year or the last days. **Everything here is a question, so it isn't read like a set**: the app sends `mode=ask`, our rules answer the plainest ones, and one small 105B question sorts the rest (`apps/api/src/sarvam/pastQuestion.ts`). The server says only what was asked (`asked`); the phone works out the answer. The pop-up always shows which time it used, because a misread time would otherwise look right. **The examples are made from the person's own workouts and answered on the phone**, without credits. Nothing asked here changes a workout. A spoken question is answered aloud, a typed one isn't. In the search bar exercise names still search. The bar has no mic during a workout, because the workout has its own, which still knows only the questions in 47 and 48. |
>>>>>>> origin/main

## App layout

In the app, four tabs: **Home · Train · Progress · Me**. The website has the same pages in its menu, plus Community. A started workout opens full
screen and can be shrunk to a bar above the tabs.

| Screen | What it does |
|---|---|
| Welcome | First start and after logging out: create account, sign in or continue as guest, or continue with Google, then name and weekly goal. **Try the demo** is at the top. Has the language button and the hands-free switch. The greeting changes every 5 seconds until a language is picked (`src/lib/greetings.ts`) |
| Account | Google, or email and password, for creating an account or signing in |
| Home | Dropdown Home / Community. Home: Inko's opening, then "inko" as the title, Start or Resume with a mic button that opens a workout already listening, Start hands-free, this week's days in one row, routines. Community: your spaces, then their workouts and your own posts |
| Space | Who kept to their goal this week, its workouts, the invite code, members, the sharing switch, leave. New space and Join with a code are one short form (`src/app/space`) |
| Train | The gym, a suggestion for today, today's goals from the plan or the card to get one, routines (tap to edit or delete, round button to start), start without a routine, exercise library |
| Active workout | One exercise per page: the moving figure, its sets, then its two-month stats. At the bottom, hands-free and a mic at the right. The rest timer takes the wide space while it runs. Tap a set's number for its type, goal and remove. The last page suggests exercises, and has search, finish and discard |
| Equipment | From the gym on Train: how to use it, what it's good for, its exercises |
| Warm-up | Easy moves before a workout, with a moving figure. Skip at any time |
| Plan | A board to upload a photo, PDF or Word file or pick a ready-made week, check it, then see every day and start any of them |
| Workout summary | Time, volume, sets, PRs reached, photos and a post, sharing to social media, sets per muscle |
| Exercise library | Search, filter by muscle, create your own |
| Exercise detail | How to do it, two-month stats with a chart, next-weight suggestion, all-time best, every past set |
| Show Inko | Read a meal, a body report, a machine or a spoken routine, then check it before saving. Opened from Progress (meal, report) and Train (machine, routine) |
| Body and food | One day's calories, protein, water, weight and measurements. Step back to change or clear an earlier day |
| Progress | "How you're doing", Ask Inko about your training, stat tiles, weekly volume chart, month calendar with the streak, the last 3 workouts, sets per muscle, main lifts, recent PRs, food today, body weight |
| Muscle | From the bars on Progress: how much it was trained, with which exercises, and a way to its workouts and to more exercises |
| Past workouts | Every workout by month, filtered by muscle, or only one day or week |
| Personal records | Every PR, newest first |
| Appearance | From Me: light or dark, a theme, your own colours, and the font, its style and its size |
| Me | Name, weekly goal, injuries, spoken replies on or off, male or female voice, double-check on or off, language, light or dark and the theme, kg or lb, default rest time, account (create, sign in, log out), sync status, delete my data |

---

## Later (agreed, not built yet)

**Voice** (the mic button on the active workout is done)
- "Start push one" / "start pull one" starts a saved routine by its name.
- Routine names are said the way they're written: "start push one" → **Push 1**.
- Rest commands and injuries by voice in the eight languages beyond Hindi and Telugu.

**App**
- Voice for custom exercises, and a figure for them.
- Google sign-in in the installed app. Confirming emails (needs our own email service). Signing in with a phone number.
- Reminders and buddy alerts.
- Remove SQLite and its headers from the website, once people's data has moved.
- A contrast slider, and copying a theme to share it.
- Supersets, plate calculator, warm-up calculator.

**Community, after sign-in**
- Likes and comments. A notification when someone finishes a workout. Following people outside a space.

**Later stages from `docs/plan/INKO_PLAN.md`**
- Friends and groups, the buddy call, widgets.
- The `commands`, `goals` and `usage_daily` tables from the build plan.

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
`inko-api`). GitHub Actions
(`.github/workflows/deploy.yml`) tests and deploys both when `main` changes.
**Test site:** merging a branch into `staging` puts it on https://staging.inko-gym.pages.dev, with
its own voice server and lower limits but the same Supabase. Pull requests to `main` come from the
feature branch, not from `staging` ([how](docs/guides/HOW_WE_DEPLOYED.md#trying-a-branch-before-it-goes-live)).
`npm run deploy:web` and `npm run deploy:api` do it from your computer.

See the README. In short: `npm install`, then `npm run dev:mobile` for the app
(press `w` for web) and `npm run dev:api` for the voice server.

Supabase keys go in `apps/mobile/.env` (see `.env.example`). Only the
**publishable (anon) key** goes in the app. The secret (service role) key never
goes in the app, the repo or a chat.
