# How Inko uses Sarvam Prism

Prism gives a second opinion on what Sarvam 105B understood, just before the app
saves it. It answers one question with a score from 0 to 1: "Is that exactly what the
speaker meant?" Below 0.15, Inko asks the person to say it again.

**It's built and on by default.** People can turn it off under **Me → Double-check my
sets**.

## Why we need it

[Our own checks](CHECKS.md) make sure that every number was said. They can't tell if a
number is in the wrong place:

| You say | 105B answers | Our checks | Prism |
|---|---|---|---|
| Bench 60 kilo, 8 reps | 60 kg, 8 reps | Pass | Pass |
| Bench 60 kilo, 8 reps | **8 kg, 60 reps** | Pass, both were said | Asks |
| Bench 60 kilo, 8 reps | **Squat**, 60 kg, 8 reps | Pass | Asks |

## How it works

```mermaid
flowchart TD
    llm["Sarvam 105B<br/>suggests an action"] --> check{"Our checks:<br/>was it really said?"}
    check -- No --> ask["Ask the person"]
    check -- Yes --> on{"Double-check on?"}
    on -- No --> save(["The app saves it"])
    on -- Yes --> prism["Sarvam Prism<br/>gives a score"]
    prism -- "0.15 or more" --> save
    prism -- "Below 0.15" --> ask
    prism -. "Slow or down" .-> save

    classDef sarvam fill:#dbe7ff,stroke:#2f5fd0,color:#10224f
    classDef ours fill:#dcf3e1,stroke:#2e8b4a,color:#123d20
    class llm,prism sarvam
    class check,on,ask,save ours
```

Prism never changes an entry. It gives a score, and our code decides.

We send the sentence, the last entry, what Inko just asked and the entry in plain words,
such as "Add new, already done: Flat barbell bench: 1 set, 60 kg, 8 reps". We don't send
the person's name or ID.

## Settings we chose, and why

| Setting | Value | Why |
|---|---|---|
| Cut-off | 0.15 | At 0.25, needless questions rose from 1 to 5 in 76 |
| Longest wait | 1 second | It usually takes about 0.1 seconds. After a second we save without it |
| Tries | 1 | A second opinion isn't worth a longer wait |
| Not checked | Goals, summaries, timed exercises | The app can't save these by voice yet, and explains that itself |
| Not checked | Sentences where no set has its reps, such as "Squat 80 kilo" | Prism refused 4 of 5 of these at the start of a workout. Nothing is finished yet: Inko asks for the reps |

## What we tested

On 27 December 2026 we took our 79 test sentences and made wrong entries for them that
our own checks let through.

| Prism looked at | Result at 0.15 |
|---|---|
| Right entries questioned for no reason | 1 of 76: "Plank 60 seconds", which we no longer ask about |
| Swapped, missing or replaced numbers, and wrong exercises | 182 of 190 caught |
| 105B's own mistakes in that run | 3 of 3 caught |
| Time and cost | about 0.1 seconds and ₹0.0004 a command |

Then we ran all 79 sentences through the finished server, with the real API:

| Sentences | Right | Asked to say it again | Would save wrong data |
|---|---|---|---|
| Everyday | 40 of 40 | 0 | 0 |
| Corrections | 10 of 12 | 2 | 0 |
| Corrections we never tuned for | 7 of 8 | 1 | 0 |
| A new set after another | 19 of 19 | 0 | 0 |

All three it asked about were real mistakes by 105B. The answers can change a little from
run to run.

## Known limits

- **It can't tell "add" from "day total", or a new set from a change.** It caught only 4
  of 30. Our own code handles part of this, so we need both.
- **It can doubt a right set,** and saying the same words again may not help.
  People can enter the set by hand or turn the check off.
- **All sentences were typed,** and we made up the wrong entries. Real voices may score
  differently. The server logs each score as `double_check`, without any words, so we can
  adjust the cut-off.
- **Test again after changing the question or how entries are described.** The cut-off
  only fits these words.

## Code

- [prism.ts](../../apps/api/src/sarvam/prism.ts): the question and the cut-off
- [understand.ts](../../apps/api/src/understand.ts): where it runs
- [prism.test.ts](../../apps/api/test/prism.test.ts): the tests
- To try it on the real API: `EVAL_DOUBLE_CHECK=1 npm run eval`
