# Inko: feature list

Every feature from the team's FEATURES chat on 25 and 26 Dec 2026, grouped by area.
For how things get built, see the [plan](INKO_PLAN.md) and the
[detailed build plan](INKO_BUILD_PLAN.md).

**Priority** is what the team said in the chat. A dash means nobody has set one yet.

**Status** is what the code on `main` did on 26 Dec 2026:

- **Built:** works in the app
- **Partly:** some of it works, and the notes say what's missing
- **Not built:** nothing yet

## 1. Workout tracking

| Feature | Priority | Status | Notes |
|---|---|---|---|
| Basic manual tracking | – | Built | Log sets, reps and weight by touch |
| Undo the last recorded set | – | Built | By saying it or with the Undo button. Covers sets logged by voice; a set logged by touch can be unticked |
| Repeat the last recorded set | – | Partly | Adding a set copies the last set's numbers, but you can't say "repeat" yet |
| Daily calendar marking | – | Built | The Progress screen marks the days you trained |
| Set and check a streak | – | Built | You set a weekly goal, and the streak counts weeks that met it |
| Sample routines instead of default workouts | – | Partly | Push 1, Pull 1 and Legs are added on first start. See [question 1](#questions-for-the-team) |

## 2. Voice

| Feature | Priority | Status | Notes |
|---|---|---|---|
| Hands-free voice agent through earphones | – | Not built | Today you tap the mic to start and stop |
| Voice feedback, so you don't have to open the phone | – | Partly | Inko speaks its replies, but only after you tap the mic. Hands-free mode depends on this |
| Search and talk to Inko in natural language, possibly personalised | Low | Not built | Voice only logs, fixes and undoes sets today |

The build plan's hands-free mode works only while the app is open. Using it with the
phone locked or in a pocket would be extra work.

## 3. Progress and AI suggestions

| Feature | Priority | Status | Notes |
|---|---|---|---|
| Personalised statistics | Moderate | Partly | PRs, charts and sets per muscle work. They aren't explained by AI |
| Personalised feedback from AI | Moderate | Not built | Home shows a short message about your weekly goal, written by fixed rules |
| Suggest today's workout | Moderate | Not built | What to train next. Only a next weight for each exercise exists, also from fixed rules |
| Notice skipped workouts, such as legs | Moderate | Not built | Sets per muscle are already counted, so the data is there |

## 4. Community and gym buddies

| Feature | Priority | Status | Notes |
|---|---|---|---|
| Community and daily feed | – | Partly | The screen exists with sample data. Real people need sign-in |
| Add workout photos to a feed post | – | Not built | Taken or uploaded after the workout. Needs the real feed and photo storage |
| Choose a gym buddy | – | Not built | Needed for the alerts below |
| Alerts when your buddy works out or hits a PR | – | Not built | Sent as notifications |

## 5. Reminders

| Feature | Priority | Status | Notes |
|---|---|---|---|
| Creative notifications, like Zomato's | – | Not built | For buddy alerts and reminders |
| Slightly mean reminders for people who keep putting it off | – | Not built | Compare with friends, remind them of their goals, or show a weight that hasn't moved |

## 6. Food and daily habits

| Feature | Priority | Status | Notes |
|---|---|---|---|
| Daily protein intake | Low | Not built | Starts as a simple reminder |
| Track calories, water and steps | Low | Not built | |
| Calories from a food photo | Low | Not built | |
| Enter food details by hand | Low | Not built | The other option when there's no photo |
| AI plan for the day's remaining meals | Low | Not built | Based on the protein still needed |

The team marked calorie, protein, water and step tracking as low. The photo, manual
entry and meal plan features belong to it, so they're listed as low too.

## 7. Body tracking

| Feature | Priority | Status | Notes |
|---|---|---|---|
| Weight tracking | – | Not built | Read here as body weight. See [question 2](#questions-for-the-team) |
| Body measurements, muscle and fat percentage | Low | Not built | Typed in or taken from a report |
| Fill in the numbers from a photo of a report | Low | Not built | Text recognition (OCR). Sarvam's Document AI could be tried here |
| Connect to machines such as InBody | Low | Not built | Only if InBody allows it |

## 8. Machine recognition

| Feature | Priority | Status | Notes |
|---|---|---|---|
| Identify a gym machine from a photo | Low | Not built | For when you don't know its name |

## Questions for the team

1. **What did "sample routines instead of default workouts" mean?** Today the samples
   are added to everyone's own routines on first start. Should they be a separate list
   to pick from instead?
2. **Did "weight tracking" mean body weight,** or the weight you lift? Lifted weight is
   already tracked.
3. **What priority do the features with a dash get?** The biggest are hands-free voice,
   the real community feed, buddy alerts and reminders.
