# Plan: demo mode

**Status: built on 28 Dec 2026** on the `demo-mode` branch. Not yet tried on a
phone with the installed app, or with a real voice.

A new person opens Inko and sees empty charts, so they can't tell what it does.
The demo lets them try Inko **before they sign in or sign up**, with 8 weeks of
made-up workouts and a short guide. It's a separate mode: it never opens, changes
or uploads anyone's real data.

The idea comes from another hackathon project, whose guest button opens a shop
that already has products, a hint to try, and Reset and Exit.

## What the person sees

```mermaid
flowchart LR
  W[Welcome] -->|Try the demo| D[Demo: sample gym and guide]
  L[Link ending in /demo] --> D
  D -->|Exit or guide finished| W
  W -->|Create account, sign in or guest| R[Real Inko, starts empty]
```

1. **Welcome** gets a new button, **Try the demo**. It asks for no name and no
   account. "Continue as guest" stays, and means using Inko for real.
2. **A link, `/demo`,** opens it directly. It's for the README, the video and judges.
3. **Home opens with the sample data**, and one thin line stays at the top of
   every page: "Demo. Nothing is saved." with **Guide** and **Exit**. In a workout
   it shows the next thing to say. "Start the demo over" is in the guide.
4. **The guide** is a list of five things to try. A step is ticked when the
   person has really done it, not when they tap it.
5. **At the end,** the guide says "Ready to start your own?" and leads to
   Welcome. Nothing from the demo is carried over.

The demo can only be entered from Welcome or the link. There is no button in Me.

## The guide

| # | Step | What to do | Ticked when |
|---|---|---|---|
| 1 | See 8 weeks of progress | Opens Progress | Progress was opened |
| 2 | Log a set by talking | Opens Push 1. Say "Bench 65 kilo, 8 reps" | A set was done |
| 3 | Fix a mistake | Say "No, 10 reps" | A finished set was changed |
| 4 | Ask how it's going | Say "How am I doing this week?" | Inko answered a question |
| 5 | Finish | Tap Finish and see the new record | The summary opened |

- Steps 2 and 3 also say how to do it by touch, for people without a mic.
  Step 4 points to "How you're doing" on Progress instead.
- The sentences to say are shown in English, Hindi and Telugu. The other eight
  languages show the English ones until someone who speaks them has checked.
- The five steps use about 3 of the demo login's 25 voice commands for the day.

## The sample data

Made by one function, `sampleGym(now)`, so it always ends near today.

| What | Details | What it shows |
|---|---|---|
| Person | "Arjun", goal of 3 days a week, kg | Greeting, weekly goal |
| Workouts | About 24 over 8 weeks: Push 1, Pull 1 and Legs | Charts, calendar, history, streak |
| Progress | Bench grows from 52.5 kg to 62.5 kg × 8, with one light week. Small exercises stay the same, or nearly every set would be a record | Records and a believable chart. 65 kg × 8 is a new record |
| Next workout | Push 1 has rested longest, and today is empty | "Train today" suggests the same routine as the guide |
| Body and food | Weight about twice a week, and food for the last few days | Body and food charts |
| Community | The sample people Inko already has | The feed |

No injuries, photos or uploaded plan are included. Every total is worked out by
Inko's normal code from these workouts, so two screens can't disagree.

## How it works

Inko is always in one of two modes, **real or demo**, and never mixes them.

| | Real | Demo |
|---|---|---|
| Data | SQLite on the phone | Only in memory, made by `sampleGym()` |
| Uploading | To Supabase | Never starts |
| Login for voice | The person's own | **Its own guest login**, kept under another name |
| Account, spaces, sharing | Yes | Hidden |

- **On the website,** the button opens `/demo`, and Inko starts without opening the
  real database. The tab remembers it's in the demo, so a refresh starts the demo
  again with fresh data. Exit loads the real app.
- **In the installed app,** the button on Welcome fills the store with sample
  data and stops saving. Exit reads the phone's database again. Closing the app
  also ends the demo.

| Choice | Good | Bad | Decision |
|---|---|---|---|
| **A separate mode before sign-in** | Can't touch real data. Easy to share as a link | Nothing carries over | **Yes** |
| Sample workouts inside a real account | Survives closing the app | Must be removed again. Changes real records and streaks | No |
| One shared demo account online | Works on every device | Everyone changes the same data. Needs a public password | No |

Real products do both of the first two. A separate mode suits a hackathon,
because people try it for a few minutes and it can't harm real data.

### What must not go wrong

Each one needs a test.

| Danger | What we do |
|---|---|
| Someone with real workouts opens the `/demo` link | The real database isn't opened, so it can't change |
| Demo data is saved or uploaded | In the demo, `persistChanges` and `startSync` don't run, and `flush` does nothing |
| Voice in the demo replaces the person's login | The demo uses its own Supabase client with its own storage name |
| Real photos are deleted, because no demo post uses them | `removeOldPhotos` never runs in the demo |
| Made-up workouts reach real people | Community shows only the sample people. New space, join and "Share it" are hidden |

**Voice is real.** It uses the same server and daily limits, so it costs Sarvam
credits. The demo's guest login is an extra anonymous user in Supabase, made
the first time someone speaks. Because it's separate, trying the demo doesn't use
up a person's own 25 commands. The limit for everyone together still applies.
Photo and plan reading work too, with the same limits.

## Files

| File | Change |
|---|---|
| `src/lib/sampleGym.ts` (new) | Makes the sample data |
| `src/lib/demoMode.ts` (new) | Whether this is the demo, and which steps are done |
| `src/lib/demo.ts` (new) | Enter, start over and exit |
| `src/lib/guide.ts` (new) | The five steps, and when each is done |
| `src/app/demo.tsx` (new) | The `/demo` link |
| `src/components/DemoBar.tsx` (new) | The line at the top, and the guide |
| `src/db/persist.ts` | `boot` skips the database in the demo. Loading moves to its own function, so Exit can use it |
| `src/lib/sync.ts`, `src/lib/supabase.ts` | No uploading in the demo, and its own login |
| `src/app/_layout.tsx` | Shows the line on every page |
| `src/app/welcome.tsx` | The button |
| `(tabs)/me.tsx`, `CommunityFeed.tsx`, `history/[id].tsx` | Hide account, spaces and sharing |
| `src/lib/signInText.ts` | The button's words in all 11 languages |

No database or server changes.

## Order

| # | Task | Done when |
|---|---|---|
| 1 | Sample data | Tests pass for every day of the week: weekly goal, streak, records, and Push 1 suggested |
| 2 | Demo mode: enter, Reset and Exit | Tests for every danger above pass |
| 3 | Welcome button, `/demo` link, the line at the top, and hidden actions | Works in light and dark, on a phone and a laptop |
| 4 | The guide | All five steps can be done by voice and by touch |
| 5 | Try it on the website and update CONTEXT.md, LAUNCH.md and TESTING.md | Someone outside the team finishes the guide without help |

Features stop on 29 Dec at 6 PM. If time runs short, task 4 becomes one line of
text: "Try saying: Bench 65 kilo, 8 reps". Tasks 1 to 3 are useful without the
full guide, but task 2 must not ship without its tests.

## Not in this plan

Keeping demo changes after a refresh, moving them into a real account, a video
tour, and spaces with real people in the demo.
