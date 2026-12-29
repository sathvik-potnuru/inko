---
name: inko-layouts
description: How Inko's pages are laid out in the phone app and on the web, including sign-in with 10 Indian languages and hands-free, the gym floor on Train, the workout scene, and the web dashboard. Use when building or changing any screen, its layout or its behaviour at different widths in apps/mobile.
---

# Inko layouts

Read `skills.md` (colour, touch, motion) and `CONTEXT.md` (decisions) first. This
file adds the layout of each page. Where it differs from them, this file wins:
update their text in the same change.

## 1. Two layouts, one app

| Where | Layout |
|---|---|
| Android / iOS app, any size | **App**: one thing per screen, bottom tabs, thumb reach |
| Web, 1100 px and wider | **Dashboard**: 240 px sidebar, top bar, grid of cards |
| Web, 768 to 1099 | **Dashboard**: 72 px icon-only sidebar, two columns |
| Web, under 768 (phone browser) | **Dashboard**: one column of the same cards, top bar with search, and the five pages as icons at the bottom |

- Choose the layout in one hook, `useLayout()` in `src/lib/layout.ts`. It returns
  `"app" | "narrow" | "medium" | "wide"`, from `Platform.OS` first and then the width.
  Screens never check the width themselves.
- **Same content, different arrangement.** Both layouts use the same routes, store and
  `lib/` functions. A feature in one must be reachable in the other.
- Resizing the window must never lose typed numbers, a running workout or rest timer,
  or turn hands-free off. Keep that state above the layout switch.
- `MAX_WIDTH` (440) stays for the app layout and for forms. The dashboard grid stops at 1440.

## 2. Look

Take the arrangement from the references, never their colours, pictures, names or text.

| Reference | Take | Leave |
|---|---|---|
| Isometric gym | A small gym floor seen from above at an angle; soft, rounded tiles around it | Lime green, emoji, heart rate, calories, workout pass, the grey background |
| Bench press screen | Big scene fading into the set rows, pill-shaped numbers, round ticks, progress ring | The photo of the person, the orange, the pause button |
| [Dashboard pin](https://www.pinterest.com/pin/1049479519445815419/) | Sidebar with the streak, wide welcome card, grid of cards with one chart each | Lime green, the body picture, sleep, heart rate, macros, steps, AI assistant |

- **Inko's own colours, always.** Only the layout comes from the references. Everything they show
  in neon green becomes:

  | In the reference | Dark | Light |
  |---|---|---|
  | Page background | black | white |
  | Cards and tiles | `colors.card` | `colors.card` (ivory) |
  | Main button, current page, chart lines and bars, rings, floor edge | ivory `#F2E2C0` | bronze `#6B5524` |
  | Ticked set, goal reached, going up | mint | green |

  Muscle colours appear only in charts and on equipment. All of them come from `src/theme.ts`;
  no hex codes in screens. If a page looks green, it's wrong.
- **Never show data Inko doesn't have.** No made-up numbers to fill a card. A card without
  data says what will appear there.
- Draw pictures with our own SVG parts: `EquipmentIcon.tsx`, `ExerciseDemo.tsx`. No stock
  photos of people, and no images copied from the references.

## 2a. The showcase page (website only)

Visitors who haven't started yet arrive at `/about` (CONTEXT.md decision 67). It has its own frame:
no menu, no top bar from `Shell`, always the whole window, always dark.

| Width | Layout |
|---|---|
| 960 px and wider | Left: the story, up to 640 px. Right: the phone (375 × 780 screen), kept in view, made smaller to fit the window's height, with "What to try" and "Start over" under it |
| Under 960 px | One column. No phone; "Try the demo" opens `/demo` |

- The page is plain HTML and CSS (`Showcase.web.tsx` and its `.module.css`), because it only exists in
  browsers. `Showcase.tsx` sends the installed app Home.
- Colours come from `darkColors` in `theme.ts` as CSS variables. No hex codes in the CSS.
- Features are plain sections with a hairline between them, never a grid of cards. Each may have one
  "… on the phone" button, shown only when the phone is there.

## 3. Welcome, sign in and create account

All three share one frame, so moving between them changes only the form.

**App**: the gym picture (`assets/gym.jpg`) on the top third, fading to black, with "inko"
above the bar. The form sits below it, so the page has no large empty area. When the
keyboard opens, the picture shrinks away and the button stays visible.

**Dashboard**: two halves. Left: the gym picture with the greeting. Right: the form, 400 px wide,
centred. Under 768 px it becomes the app version.

### Language

- A button at the top right shows the current language in its own script ("తెలుగు") and opens
  a list: English, हिन्दी, తెలుగు, தமிழ், ಕನ್ನಡ, മലയാളം, मराठी, বাংলা, ગુજરાતી, ਪੰਜਾਬੀ, ଓଡ଼ିଆ.
- Until someone picks one, the greeting changes every 5 seconds (`src/lib/greetings.ts`).
  After that it stays in their language.
- The choice changes the greeting, the explanations and problems on these three pages, and
  Inko's spoken replies. Buttons, field labels, gym words and exercise names stay in English.
- Save it on the phone, next to `theme`. Me gets the same list later (not built yet).
- **Spoken replies exist in all 11 languages.** Any further language needs all of `VOICE_TEXT`
  (`src/lib/voiceText.ts`, `src/lib/moreVoiceText.ts`), a Bulbul voice that really exists
  (`apps/api/src/sarvam/bulbul.ts`), a code in `REPLY_LANGUAGES`, and its script in
  `test/i18n.test.ts`.
- A native speaker checks each language before release. Not done yet for the eight added on
  28 Dec 2026: Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi and Odia.

### Hands-free

- One row under the form: headset icon, "Hands-free workouts", "Just talk, no tapping", and a switch.
- Turning it on asks for the microphone there, explains why first, and saves the choice.
  Workouts then open with hands-free on. If the microphone is refused, the switch goes
  back off with one line on how to allow it.
- **The mic never listens on these pages.** Emails and passwords are never spoken, sent to
  Sarvam or read aloud.
- Hide the row when voice isn't available (`voiceAvailable`).

### Form

- Keep what works: password managers (`autoComplete`), show password, Enter to submit, the
  8-character rule, and "Continue as guest".
- Problems appear beside the field they're about. Nothing typed is cleared.

## 4. Pages in the app

- **Home**: stays bare. Inko's opening, what to train next with Start, the week as a barbell, routines as painted cards. The gym floor
  does **not** go here: Home was already too busy once.
- **Train**: the gym floor is the header, about a third of the screen (section 5). Then today's
  goals from the uploaded plan, or one card with a small drawing to get a plan. Routines
  below as painted cards, then the exercise library.
- **Plan**: one dashed card to drop or choose a file, with one simple line drawing, then a pinboard that scrolls (`PinBoard scrolls`) with ready-made weeks as posters, each a button with its own figure that moves when pointed at. Then check it (one card per line, with the page's own words), then the days as chips.
- **Workout**: the scene (section 6).
- **Workout summary**: numbers first, then "Share it" with photo tiles, a caption and Post to feed.
- **Progress**: "How you're doing" and "Ask Inko about your training" (side by side on wide), then one large chart, then plain rows. **Me**: the pinboard (section 7), two columns; the profile, injuries, account and data cards take the full width.

## 5. The gym floor (Train)

**Built**: `components/GymFloor.tsx`.

- A tile in isometric view: 30° angles, one light from the top left, soft shadow, ivory edge
  (bronze in light). Dark rubber floor in both themes.
- On it, five or six pieces of our own equipment: rack with a barbell, dumbbells, cable machine,
  leg press, pull-up bar, mat. One small figure in the style of `ExerciseDemo`.
- It does something: choosing a routine lights up the equipment it uses and dims the rest.
  Tapping a piece opens its page: how to use it, what it's good for, its exercises. Each piece has a label for screen readers
  and a target of 44 px or more.
- Only the figure moves, and slowly. It's still with less motion turned on, and it stops when another page is open.
- No floating emoji, dots or sparkles.

## 6. The workout scene

**The app's scene is built**: `components/WorkoutScene.tsx`. The large scene on the dashboard isn't.

**App**, from the top:
1. Scene, up to 42% of the height: the exercise's own `ExerciseDemo` figure, large, under a spotlight,
   fading into black. Back is at the top left, Finish at the top right. The figure moves for two
   repetitions when the exercise opens, then rests. Tap to play it again.
2. Set rows over the fade: number, weight pill, reps pill, round tick. No column headings.
   The current set is brighter and larger, and shows its goal and last time. Done ticks are green.
3. A ring with the workout's sets done ("3/8") is on the scene. The exercise name and muscle are between
   the scene and the sets. Hands-free and the mic are at the bottom.

- The more sets, the shorter the scene (never under 110 px), so all the sets are visible when they fit. With the keypad open the
  page scrolls to the number being typed.
- Exercises are changed by the row of names, the Next button or a sideways swipe (decision 31). Up and down only scrolls.
- Custom exercises have no figure: show their equipment large in the same light.

**Dashboard**: left column (7 of 12) has the scene and the sets. Right column (5 of 12) has the
exercise list with the current one marked, two-month stats, the rest timer and voice. Everything
fits without scrolling at 1366 × 768. Keys: Tab between numbers, Enter to tick, ↑ ↓ to change
exercise. Keys do nothing while someone types a note.

## 7. The dashboard (web)

**Built** (`components/web`): the menu, top bar, grid and all pages. Still to come: the large
workout scene on laptops.

**Sidebar**: inko, Home, Train, Progress, Community, Me. At the bottom, the streak with this week's
seven days. The current page is marked by a filled background, not only by colour.

**Top bar**: search for exercises or ask Inko, with a mic that is hidden during a workout (`/` focuses it; examples open below, and the answer opens in a pop-up in the middle), Resume with the time while a workout is going,
light or dark, account. Each page keeps its own title below it.

**Home grid**, 12 columns, 16 px gaps. Each card has one job:

| Card | Columns | From |
|---|---|---|
| Greeting with the gym picture, what to train next, Start, hands-free | 12 | `components/NextUp.tsx` |
| The week as a barbell, with days and weight lifted | 12 | `components/ThisWeek.tsx` |
| Routines as painted cards | 12 | `components/RoutinePoster.tsx` |
| Volume per week, the exercise done most | 6 + 6 | same as Progress, `ExerciseTrend` |
| Previous workouts, sets per muscle ring | 6 + 6 | `lib/stats.ts` |
| Recent PRs | 12 | same as Progress |
| Month calendar | 12 | same as Progress |

Write a page once with `Grid`, `Cell` and `Section`: in the app they come out one under the other.

- Train: gym floor beside today's goals and the routines. Progress: the charts in a grid, history as a table.
  Me: a pinboard (`components/PinBoard.tsx`): cards of different heights, each placed under the shortest column, then stretched so all columns end on one line. On wide that line is the bottom of the window: pictures take most of the extra height, and controls sit in the middle of theirs. Me uses the full width, and on screens larger than a laptop the whole board is enlarged (`zoomFor`), up to 1.5 times. Four columns on wide (three when tight), two below.
  On wide it must fit a 1366 × 768 window without scrolling: titles sit beside their icons, tall cards go first, and the exercise picture shows only on taller windows.
  One setting per card. The profile card has **this week as a barbell** (`WeekBar`): an accent plate on each side for every day trained, a white outline for the next day, faint ones after it, and one picture tile shows the
  exercise done most. Don't use `gym.jpg` here: it's for signing in and Home's opening. One card has the soft tint.
- Cards are allowed here because a wide screen shows many things at once. Still never a card in a card.
- Hover shows the exact number on a chart and the exercise figure on a picture. The same must
  work with the keyboard and by touch.

## 8. Order to build

Each step ends working and tested, and is shown to the person before the next.

1. `useLayout()`, sidebar and top bar, with today's pages inside.
2. Welcome, sign in and create account, with language and hands-free.
3. Workout scene, app then web.
4. Gym floor on Train.
5. Home, Progress, Train and Me on the dashboard.
6. Spoken replies in the other eight languages (done, not yet checked by native speakers).

Update `CONTEXT.md` as each lands: 15 (web layout) with step 1, 21 (languages) with steps 2 and 6,
22 and 31 with step 3.

## 9. Before you finish

- [ ] App: 360 and 440 wide. Web: 390, 768, 1024, 1366 and 1920. Dark and light
- [ ] Resized the window during a workout with hands-free on: nothing was lost
- [ ] All 11 languages fit the sign-in page at 360 wide; Tamil and Malayalam are the longest
- [ ] New account, wrong password, offline, guest, microphone refused
- [ ] No neon green anywhere, and no hex codes in screens
- [ ] No history, one workout, two months of workouts
- [ ] Keyboard only on the web, with a visible focus ring
- [ ] Less motion turned on
- [ ] No console errors, and `npm run check` passes
- [ ] Say what was tested only in a browser and not on a phone
