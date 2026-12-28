# How Inko uses Sarvam 105B

Sarvam 105B is Inko's understanding step. Saaras turns speech into a sentence,
and 105B turns that sentence into an action our code can use.

```
"Bench 60 kilo, 8 reps"  ->  add 1 set, flat barbell bench, 60 kg, 8 reps
```

People say the same thing in many ways and languages, so fixed rules wouldn't be
enough. For the flowcharts, see [FLOW.md](FLOW.md).

## What we send

| Part | Why |
|---|---|
| Instructions | For example, "use only numbers the speaker said" |
| Our 121 exercises, without cardio, and their other names | So "bench" becomes `flat_barbell_bench` |
| Today's sets, goals and the last entry | So "10 reps the" knows what to fix. The app sends this from the current workout |
| The sentence, and the numbers our code found in it | Our code reads words like "saath" (60) more reliably than the model |

We don't send the person's name or ID.

## The six actions

105B can't chat back. It has to choose from this list, which is called tool
calling.

| Action | Meaning | Example |
|---|---|---|
| `log_sets` | Add sets, or set the day's total | "Bench 60 kilo 8 reps" |
| `fix_last` | Change the last entry | "Nahi, 10 reps the" |
| `undo_last` | Remove the last entry | "Last wala hata do" |
| `set_goal` | Set a target for today or the week | "Hafte mein 4 din gym jaana hai" |
| `get_summary` | Sum up today or the week | "Aaj ka workout summarize kardo" |
| `ask_user` | Off topic, or not clear | "Aaj mausam kaisa hai?" |

A short list means fewer mistakes, and a sentence can never trigger something we
didn't allow. The app carries out logging, fixing and undoing. It says that goals
and summaries come later.

## Settings

| Setting | Value | Why |
|---|---|---|
| `model` | `sarvam-105b` | Best on our test sentences |
| `tool_choice` | `required` | It must choose an action |
| `reasoning_effort` | `none` | Long thinking would add delay to every set |
| `temperature` | `0` | Keeps answers as consistent as possible |

## Reusing the prompt (caching)

Almost all of our prompt is the same every time: the instructions, the exercises and
the tools. Sarvam keeps its work on that part and reuses it for the next request,
whoever sends it. It does this by itself. Only the reading is reused, never an answer.

It matches from the first word and stops at the first difference, so the order matters:

| Order | Part | Reused |
|---|---|---|
| First | Tools, instructions and exercises | Yes |
| Last | The workout and the sentence | No |

We sent seven real requests on 26 December 2026:

| Request | Prompt tokens | Reused |
|---|---|---|
| Six different sentences, two of them with a workout | 3,007 to 3,034 | 2,944 to 2,976, about 98% |
| One with a random code added before the instructions | 3,044 | 1,728, about 57% |

Reading the prompt cost about ₹0.001 instead of ₹0.03, at ₹10 per million tokens and
₹0.25 for reused ones. Saaras and Bulbul cost the same as before.

**So never put a date, a name or anything personal in the instructions.** It goes in
the last message. A test checks this. The server logs `llm_usage` with the token counts
for each request, and no words. If `cached` stays near 0, the start of the prompt keeps
changing.

## The model suggests, our code decides

A wrong weight that is saved silently is Inko's worst mistake, so our code checks
every answer.

| Check | If it fails |
|---|---|
| The answer fits our format | Ask 105B once more, then say "Samajh nahi aaya" |
| Weight and reps were in the sentence | Remove that number |
| The set count or goal was in the sentence | Ask "How many?" One set is allowed without saying it |
| The exercise is clear | Ask "Which exercise?" |
| The number is possible: up to 20 sets, 200 reps, 600 kg | Ask to say it again |
| No sets were added that nobody mentioned | Ask "How many?" |
| A correction changes something | Say it isn't clear |
| A number replaced with "sorry" or "nahi" was dropped | Ask to say it again |

If one part of a sentence needs a question, none of it goes through.

**Example:** you say "Bench 8 reps" and 105B answers 8 reps at 60 kg. The 8 was
said, so it stays. The 60 wasn't, so it is removed.

For how this works step by step, with a flowchart, see [CHECKS.md](CHECKS.md).

## Results

We first wrote 40 sentences in Hindi, English and Hinglish, each with the answer a
person would expect.

| Model | Right | Would save wrong data | Usual time |
|---|---|---|---|
| **`sarvam-105b`** | 39 of 40 | 0 | about 0.4 s |
| `sarvam-105b-conversations` | 38 of 40 | 0 | about 0.3 s |

The second model is faster, but it lost the weight on "Bench 60 kilo, 10, 8, 6"
in both runs. That is a common way to log sets, so we kept `sarvam-105b`.

### When people correct themselves

A real person said "Bench press 10 count, sorry, 5 counts பண்ணு", and Inko
understood two sets instead of one set of 5. We added a rule for this, a check in
our own code, and 20 new test sentences. We didn't tune the rule on 8 of them.

| Sentences | Before | After |
|---|---|---|
| Corrections | 6 of 12 | 11 of 12 |
| Corrections kept aside | 1 of 8 | 8 of 8, then 7 of 8 |
| Everyday sentences | 39 of 40 | 40 of 40, then 39 of 40 |

We ran the new rule twice, and the answers changed slightly between runs. "Bench
60 kilo, 10, 8, sorry 7, 6" still isn't understood, so our code asks the person to
say it again. In the second run, one kept-aside sentence was read as a change to
an earlier entry instead of a new set.

### What we fixed along the way

The first run got 33 of 40.

| Problem | Fix |
|---|---|
| "saath" (60) was misread | Our code finds the numbers and gives them to the model |
| "3 sets" came back as three single sets, which skipped a check | Our code joins them, then checks the count |
| With two exercises, one got a set that belonged to the other | Clearer instructions, and a check across the whole sentence |

## Known limits

- We improved the instructions using these same 40 sentences, so expect a lower
  score on new ones.
- If Saaras hears 7 instead of 60, these checks see 7 and accept it.
- If 105B swapped the reps and the weight, both numbers were said, so it would
  pass.

## Code

- [llm.ts](../../apps/api/src/sarvam/llm.ts): instructions and the request
- [tools.ts](../../apps/api/src/actions/tools.ts): the six actions
- [numbers.ts](../../apps/api/src/actions/numbers.ts): finds numbers in a sentence
- [names.ts](../../apps/api/src/actions/names.ts): finds exercise names in a sentence
- [check.ts](../../apps/api/src/actions/check.ts): the checks
- [sentences.ts](../../apps/api/evals/sentences.ts): the 79 test sentences. Run
  them with `npm run eval`
