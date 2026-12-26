# Inko: features and priorities

Collected from the team chat on 26 Dec 2026. This says **what** to build and in what order. [INKO_PLAN.md](INKO_PLAN.md) and [INKO_BUILD_PLAN.md](INKO_BUILD_PLAN.md) say **how**.

## Goal

Inko is a voice-first gym tracker for Indian gym-goers. You say your set in your own language, such as "Bench 60 kilo, 8 reps ho gaye", and Inko saves it and says it back.

Typing between sets is annoying, so most people stop logging. Inko makes logging take seconds, then uses your progress and your friends to keep you coming back.

**Deadline:** submissions close at 12 AM IST on 30 Dec. Not everything here will fit, so work from the top.

## Order of work

| Step | What | Priority |
|---|---|---|
| 1 | Manual tracker, phone prototype, website | Now |
| 2 | Voice | Now |
| 3 | Progress and suggestions | Moderate |
| 4 | Friends and notifications | After step 3 |
| 5 | Extras | Low |

The team set "moderate" for AI statistics and suggestions, and "low" for the items marked **(team)** in step 5. Everything else is a suggested order, so change it if you disagree.

## Step 1: manual tracker, prototype and website

| Feature | Done when |
|---|---|
| Add a set | You can pick an exercise and save sets, reps and weight by touch |
| Edit or delete a set | A wrong number can be fixed without voice |
| Undo the last command | The last change is reversed; doing it twice reverses two |
| Repeat the last set | One tap adds the same exercise, reps and weight again |
| Goals | You can set sets per exercise for today, and gym days per week |
| Calendar and streak | Days you trained are marked, and your current streak is shown |
| Android and iPhone prototype | The app opens and logs a set on a real phone |
| Showcase website | A public link explains Inko and shows our work |

## Step 2: voice

| Feature | Done when |
|---|---|
| Speak a set | A spoken sentence becomes a saved set |
| Fix, undo, repeat, goal and summary by voice | Each one works by speaking |
| Ask when unclear | Inko asks instead of guessing, and never saves a number you didn't say |
| Spoken reply | Inko says the result aloud |

Speech-to-text is on `main`. Understanding with Sarvam 105B is on the `sarvam-105b` branch, not merged yet. Saving and spoken replies are not built.

## Step 3: progress and suggestions

| Feature | Notes |
|---|---|
| PRs and weight progression | Worked out by our code, not by the AI |
| Body weight tracking | Assumes "weight tracking" in the chat meant body weight |
| Personal statistics and feedback | The AI explains numbers our code worked out |
| Today's workout suggestion | What to train today, based on recent workouts |
| Skipped muscle groups | For example, "You haven't trained legs in 9 days" |

## Step 4: friends and notifications

| Feature | Notes |
|---|---|
| Gym buddy | You choose who gets your alerts and whose alerts you get |
| Buddy alerts | A notification when your buddy works out or hits a PR |
| Community and daily feed | Who trained today, and what they achieved |
| Leaderboard | Rewards showing up, not lifting the most |
| Creative reminders | Playful, in the style of Zomato's notifications |

### Reminder tone

The more someone puts off training, the cheekier the reminder gets. It can use their goal, a friend's activity or a weight that hasn't moved. These examples are drafts:

| Situation | Example |
|---|---|
| Missed one day | "Dumbbells ne poocha, aaj aa rahe ho?" |
| Behind on the weekly goal | "Goal 4 din ka tha. Abhi 1 hua hai. Maths weak hai ya legs?" |
| A friend trained today | "Rahul ne aaj legs kiye. Tumne excuses." |
| Weight hasn't moved | "Bench 3 hafte se 60 pe hai. Shaadi kar li kya usse?" |

Suggested limits: tease about effort, never about someone's body, and let people turn it down or off.

## Step 5: extras

| Feature | Notes |
|---|---|
| Identify a machine from a photo **(team)** | For when you don't know its name |
| Calories, protein, water and steps **(team)** | Daily protein starts as a simple reminder |
| Food by photo or typed in | Estimates calories from a photo |
| Meal suggestions | Plans the day's remaining meals around protein |
| Body measurements, muscle and fat percentage **(team)** | Typed in first |
| Read a body report from a photo | Fills in the measurements for you |
| InBody or similar machines **(team)** | Only if they allow it |
| Search and chat with Inko in plain language **(team)** | Could be personalised |

## Decisions the team needs to make

1. **Does the buddy call stay?** The build plan has Inko "calling" you when you skip. The chat list has notifications instead. Doing both before the deadline is a risk.
2. **What can friends see?** The build plan hides weights and keeps PR sharing off by default. Buddy PR alerts need the person to turn sharing on.
3. **How are buddy alerts sent?** The build plan schedules reminders on the phone, with no push server. Alerts about someone else's workout need push notifications.
4. **Did "weight tracking" mean body weight?** Step 3 assumes so.

## Changes needed in the build plan

- "Repeat the last set" is new. It needs its own action, next to `undo_last`.
- Streaks move from the friends stage to step 1.
- Body weight moves from "after the hackathon" to step 3.
