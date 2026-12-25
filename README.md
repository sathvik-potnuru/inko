# inko
Inko: a voice-first gym tracker and buddy that speaks your language.


Built for the Sarvam Year-End Hackathon, Resolution 02: Hit the Gym.

## Status

Planning is done and building starts next. Nothing runs yet.

## Planned Sarvam products

| Product | Job in Inko |
|---|---|
| Saaras | Turns speech into text |
| Sarvam 105B | Understands the request and picks the action |
| Bulbul | Speaks the reply |
| Voice Agents | The in-app buddy call when you skip a workout |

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
