# How Inko checks Sarvam 105B's answers

Sarvam 105B only suggests an action. Our own code, in
[check.ts](../../apps/api/src/actions/check.ts), decides whether to accept it. It
is a guardrail: ordinary code with no AI, so the same input always gives the same
result.

We need it because 105B can make mistakes, and a wrong weight that is saved
silently is hard to notice later.

## Where it sits

```mermaid
flowchart LR
    sentence(["Your sentence"]) --> llm["Sarvam 105B<br/>suggests an action"]
    llm --> format["tools.ts<br/>is the format right?"]
    format --> check["check.ts<br/>is the content believable?"]
    sentence --> check
    check --> result(["Action or question"])

    classDef sarvam fill:#dbe7ff,stroke:#2f5fd0,color:#10224f
    classDef ours fill:#dcf3e1,stroke:#2e8b4a,color:#123d20
    class llm sarvam
    class format,check ours
```

Your sentence goes to `check.ts` too, because it is the evidence that the answer
is compared with.

After these checks, Sarvam Prism gives a second opinion, unless the person turned that
off. See [PRISM.md](PRISM.md).

If the format is wrong, we ask 105B once more. If it is wrong again, Inko says
"Samajh nahi aaya" and `check.ts` never runs.

## How to use it

The server calls `understand`, in [understand.ts](../../apps/api/src/understand.ts).
It asks 105B, then passes the answer to `checkActions`:

```ts
const suggested = await chooseActions(transcript, options); // from 105B
const result = checkActions(suggested, transcript, lastExerciseId);
```

| Input | What it is |
|---|---|
| `suggested` | The actions 105B chose |
| `transcript` | What the person said or typed |
| `lastExerciseId` | The exercise of the last entry. Empty if nothing was said yet in this workout |

It gives back either actions or a question, never both:

```ts
{ actions: [ /* one or more */ ], question: null }
{ actions: [], question: "which_exercise" }
```

Always use this result, never 105B's own answer.

## The flow for logging sets

```mermaid
flowchart TD
    start(["log_sets from 105B"]) --> kept{"Both numbers around<br/>'sorry' or 'nahi' kept?"}
    kept -- Yes --> again["Ask: say it again"]
    kept -- No --> exercise{"Exercise clear?"}
    exercise -- No --> which["Ask: Which exercise?"]
    exercise -- Yes --> extra{"Sets nobody<br/>mentioned?"}
    extra -- Yes --> many["Ask: How many?"]
    extra -- No --> count{"Set count said,<br/>or just 1?"}
    count -- No --> many
    count -- Yes --> said{"Reps and weight said?"}
    said -- "One wasn't" --> drop["Remove that number"]
    said -- Yes --> limits
    drop --> limits{"Numbers possible?"}
    limits -- No --> again
    limits -- Yes --> accept(["Accept the action"])

    classDef ours fill:#dcf3e1,stroke:#2e8b4a,color:#123d20
    classDef ask fill:#fff0d6,stroke:#b7791f,color:#4a2f05
    class kept,exercise,extra,count,said,drop,limits ours
    class again,which,many ask
```

This is slightly simplified: the code checks whether each number is possible
right after checking that it was said.

If any part of a sentence needs a question, none of it goes through. That way,
half a command is never saved.

## What it checks for each action

| Action | Check |
|---|---|
| `log_sets` | Everything in the flowchart above |
| `fix_last` | Numbers that weren't said are removed. If nothing is left to change, Inko says it isn't sure |
| `set_goal` | The target must have been said and be possible. A goal for sets also needs a clear exercise |
| `undo_last`, `get_summary` | Nothing, because they carry no numbers |
| `ask_user` | Becomes a question: off topic, or unclear |

### Limits

| Number | Most allowed |
|---|---|
| Sets | 20 |
| Reps | 200 |
| Weight | 600 kg |
| Goal, sets in a day | 50 |
| Goal, gym days in a week | 7 |

Pounds are converted to kg, so 135 lb becomes 61.23 kg.

## Examples

These show what `check.ts` does when 105B gives each answer.

| You say | 105B answers | Result |
|---|---|---|
| Bench 60 kilo 8 reps | 1 set, 8 reps, 60 kg | Accepted |
| Bench 60 kilo 8 reps | 1 set, 8 reps, **80 kg** | 1 set, 8 reps, no weight |
| Bench 8 reps | **4 sets**, 8 reps | "How many?" |
| Woh wali machine pe 3 sets kiye | 3 sets, exercise unclear | "Which exercise?" |
| Bench 900 kilo | 1 set, 900 kg | Say it again |
| Bench press 10 count, sorry, 5 counts | 10 reps **and** 5 reps | Say it again |
| Bench press 10 count, sorry, 5 counts | 5 reps | Accepted |

In the second example, the code doesn't put 60 back. It never guesses, and a
missing weight is easier to notice than a wrong one.

## A new set must not replace the last one

After a bench set, 105B read "Bench 70 kilo" as a change to that set, so a saved
weight would have been replaced. People who correct themselves say so ("nahi",
"galat") or leave the exercise out ("65 kilo tha").

So if 105B wants to change the last set, but the sentence names an exercise and has
no correction word, we ask 105B again without telling it about the last set. If it
still wants a change, Inko asks the person. The same happens while Inko waits for
missing reps, if the sentence names a different exercise. This costs a second request, only in
this case.

"10 more reps at 60 kilo" names no exercise, but was also read as a change. So words
such as "more", "another" and "ek aur" count as a new set too. The second answer then
has no exercise, so our code puts back the last one. It does this only if 105B first
took the sentence to be about that exercise. If not, Inko asks which one.

A new set can also correct itself. After a bench set, "Squat 80 kilo 5 reps, sorry 6
reps" once changed the bench. So if another exercise is named before the correction
word, it counts as a new set. "No, it was incline bench" has the correction word
first, so it stays a change.

Saaras sometimes splits a name, such as "Lat pull down" for "Lat pulldown". We
ignore spaces and hyphens when we look for names, and fix the spaces before 105B sees
the sentence. The person still sees their own words. Hyphens stay, because 105B
understood "Push-ups 20, sorry 25 reps" better than "pushups 20, sorry 25 reps".

We first tried one more line in the instructions. It fixed this sentence but made
others worse, so we took it out.

## What it can't catch

- **Saaras mishearing.** If you say 60 and Saaras writes 7, the 7 counts as said.
- **Swapped numbers.** "60 reps at 8 kg" passes, because both numbers were said and
  both are possible. [Prism](PRISM.md) catches most of these.
- **The wrong exercise.** If you say squat and 105B picks deadlift, it passes. The
  code checks that an exercise was chosen, not that it matches your words. Prism catches
  most of these too.
- **A new set that starts with a correction word.** "Actually, 10 more reps" and
  "Sorry, squat 80 kilo" count as corrections, so 105B's change to the last set is accepted.
- **Correction words it doesn't know.** It looks for a fixed list, such as
  "sorry", "nahi", "illa" and "I mean".

- **105B changing its mind.** The same sentence can get a different answer on
  another day. Our 8 untuned corrections scored between 5 and 8 in repeated runs. The
  worst miss read "Bench press 12 count, மன்னிக்கவும், 10 count" as a change to the
  last set, which would alter a saved set if there is one.

So the app must always show the result and make it easy to fix.

## Code

- [check.ts](../../apps/api/src/actions/check.ts): the checks
- [understand.ts](../../apps/api/src/understand.ts): asks 105B, and asks again if needed
- [numbers.ts](../../apps/api/src/actions/numbers.ts): finds the numbers that were said
- [names.ts](../../apps/api/src/actions/names.ts): finds the exercises that were named
- [tools.ts](../../apps/api/src/actions/tools.ts): the format check
- [check.test.ts](../../apps/api/test/check.test.ts): the tests. Run them with
  `npm test`
