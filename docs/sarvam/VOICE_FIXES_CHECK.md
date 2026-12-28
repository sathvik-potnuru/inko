# Voice fixes: causes, fixes, and what to check

> **Joined on 28 Dec 2026.** `main`, with `voice-server-improvements` in it, was merged into
> `voice-set-fixes`. Problem 2 is decided: **numbers alone are always the next set.** The one
> name for the exercise on the screen is `open_exercise`. The rest of this file describes the
> two branches before that.

Two of us fixed the same voice problems at the same time, on two branches:

| Branch | State on 27 Dec 2026 |
|---|---|
| `voice-server-improvements` | On GitHub, up to commit `cdaf154`. Not merged into `main` yet |
| `voice-set-fixes` | Only on Ruthrapathy's computer. Not committed or pushed |

This file lists each problem, its cause, our fix, and whether
`voice-server-improvements` has it too.

**To check with Claude, open the repo on `voice-server-improvements` and say:**

> Read VOICE_FIXES_CHECK.md. For each numbered problem, check whether this branch
> already fixes it. Read the code and run the test in "How to check". Answer with a
> table: fixed, partly fixed or not fixed, with the file and line. Don't change any code.

## Summary

We ran the same cases through the code of both branches. The AI's answers were made up,
so this tests our own code and not Sarvam.

| # | Problem | `voice-set-fixes` | `voice-server-improvements` |
|---|---|---|---|
| 1 | Asks "Which exercise?" on that exercise's page | Fixed | Fixed, in another way |
| 2 | A new set replaces the last one **during the rest** | Fixed | **On purpose: it changes the last set** |
| 2 | A new set replaces the last one **after the rest** | Fixed | Fixed |
| 3 | Reps typed by hand, then the next set replaces that one | Fixed | **Still happens** |
| 4 | Never asks for a missing weight | Fixed | **Still happens** |
| 5 | 105B swaps weight and reps | Fixed | Fixed, in another way |
| 6 | "12 kilos, 8 reps, set 2" read as two sets | Fixed | **Can still happen** |
| 7 | Prism refuses right sets with no exercise name | Fixed | Fixed, in another way |
| 8 | A bare "135" in pounds is saved as kilos | Fixed | Not in the code |

**One rule needs a decision.** See problem 2.

## The problems

Every example starts on the Incline dumbbell press page.

### 1. "12 kilos, 8 reps" got "Which exercise?"

- **Cause:** the app sent the sentence, the ticked sets and the last voice command, but not
  the exercise on the screen. In a new routine the last two are empty, so 105B couldn't know.
- **Fix:** `voiceContext` sends the open exercise, and 105B is told to use it when none is named.
- **Both branches do this, with different names:** `current_exercise` in ours, `open_exercise`
  in the other. Only one can stay.
- **How to check:** with a new routine open, `voiceContext(...)` should include
  `incline_dumbbell_press`.

### 2. "12 kilos, 8 reps" changed set 1 instead of adding set 2

- **Cause:** 105B can answer `log_sets` (add) or `fix_last` (change the last one). With only
  numbers in the sentence, it sometimes chose `fix_last`.
- **Our fix:** numbers alone are always the next set. A finished set changes only with a word
  such as "no", "sorry", "change" or "tha". In `looksLikeNewSet` (`check.ts`):

  ```ts
  return waitingFor === null && hasNumbers && !LOOKS_BACK.test(text);
  ```

- **The other branch** uses the rest timer. After the rest it's a new set. **During the rest,
  the same words change the last set** (`asCorrection` in `understand.ts`).

| Set 1 is 12 kg × 8. Then someone says | `voice-set-fixes` | `voice-server-improvements` |
|---|---|---|
| "15 kilos, 8 reps" during the rest | Set 2 is 15 × 8 | Set 1 becomes 15 × 8 |
| "15 kilos, 8 reps" after the rest | Set 2 is 15 × 8 | Set 2 is 15 × 8 |
| "No, 15 kilos" during the rest | Set 1 becomes 15 × 8 | Set 1 becomes 15 × 8 |

**Decide together:** what should numbers alone mean during the rest?
- **A new set (ours):** an extra set is easy to see and undo, and a replaced one is easy to
  miss. People who start early don't lose a set.
- **A correction (the other branch):** repeating the numbers fixes a mistake without "no".

### 3. Reps typed by hand, then the next set replaced that one

- **Steps:** say "12 kilos". Inko asks "How many reps?". Type 8 and tick the set. Then say
  "15 kilos, 10 reps".
- **Cause:** the app remembered `needsReps: true` and never looked at the set again. So it told
  the server Inko was still waiting, and the next set was taken as the answer.
- **Fix:** `waitingFor` in `apps/mobile/src/lib/voice.ts` looks at the workout as it is now:

  ```ts
  const open = row?.sets.filter((s) => entry.last.setIds.includes(s.id) && !s.done) ?? [];
  if (open.length === 0) return null; // Ticked by hand, so nothing is missing.
  ```

- **On the other branch:** `voiceContext` still uses `latest.needsReps`, even after the rest.
  Set 1 became 15 × 10.
- **How to check:** this test should pass in `apps/mobile/test/voice.test.ts`:

  ```ts
  it("stops waiting once the set was ticked by hand", () => {
    const asked = ok(push(), [], said([group({ weight_kg: 12 })]));
    const typed = structuredClone(asked.workout);
    Object.assign(typed.exercises[0]!.sets[0]!, { reps: 8, done: true });
    expect(voiceContext(typed, asked.history).inko_just_asked).toBeNull();
  });
  ```

### 4. Inko never asked for a missing weight

- **Cause:** a set was ticked as soon as it had reps: `done: said.reps !== null`. Nothing
  checked the weight.
- **Fix:** Inko asks "How many kilos?" (or pounds), and ticks the set after the answer. The app
  then sends `inko_just_asked: "weight"`. It doesn't ask if the exercise is often done without
  a weight, such as pull-ups, or if the set or its goal has one:

  ```ts
  const lacksWeight = (exerciseId: string, weightKg: number | null) =>
    weightKg === null && exerciseKind(exerciseId) === "weight_reps" && !exerciseById(exerciseId).bodyweight;
  ```

- **Where:** `voice.ts` (`log` and `fix`), and `howManyWeight` in `voiceText.ts` for English,
  Hindi and Telugu.
- **How to check:** in a new routine with no weights, "8 reps" should leave the set unticked and
  ask. On the other branch it's ticked with an empty weight.

### 5. 105B swapped weight and reps

- **Cause:** "12 kilos, 8 reps" sometimes came back as 8 kg × 12, or as two sets. Both numbers
  were said, so the "was it said?" check passed.
- **Fix:** the word beside a number decides. Ours is `withUnitsAsSaid` in
  `apps/api/src/actions/units.ts`. The other branch has `withSaidRoles` and `joinSplitSets`.
- **Difference:** `withSaidRoles` works when the sentence has exactly two numbers. Ours also
  covers "12 kilos 8 reps 3 sets". Theirs also carries one weight over "60 kilo, 10, 8, 6".
- **How to check:** give `understand` "12 kilos, 8 reps" with a fake 105B answer of weight 8 and
  reps 12. It should save 12 kg × 8.

### 6. "12 kilos, 8 reps, set 2" was read as two sets

- **Cause:** 105B took "set 2" as a count.
- **Fix:** `withoutSetNumber` in `units.ts` removes "set 2" before asking 105B, but only when one
  set is done, so 2 is the next set's number. "3 set 10 reps" is left alone.
- **On the other branch:** nothing handles this. When we made 105B answer with 2 sets, two sets
  were saved. How often real Sarvam does that there wasn't measured.

### 7. Prism refused right sets

- **Cause:** Prism saw an exercise in the entry that nobody had said.
- **Fix:** ours tells Prism which exercise is open, but only if it isn't the last one said. The
  score for "12 kilos, 8 reps" went from 0.06 to 0.82. The cut-off is 0.15.
- **The other branch** calls it "the exercise on the screen" in the question. We didn't compare
  the two on real Prism.

### 8. Pounds saved as kilos

- **Cause:** the server didn't know the person's unit, so a bare "135" was read as 135 kg.
- **Fix:** the app sends `unit`, used only when nobody says "kilo" or "pound".
- **How to check:** look for `unit` in `CommandContext` (`packages/shared/src/commands.ts`).

## Only in `voice-server-improvements`

Keep these when the branches are joined:

- Plural names, such as "lateral raises"
- The named exercise wins when 105B picks another one
- Empty extra sets are dropped
- 105B no longer gets today's sets
- The page stays on an exercise added by voice (`workoutPages.ts`)
- A Skip button on the rest timer

## Only in `voice-set-fixes`

- "One more set" means the exercise just finished, even if the app has opened the next page
- "That machine, 10 reps" asks which exercise
- 20 more real-Sarvam test sentences, in the `open exercise` group

## What we tested on `voice-set-fixes`

| Test | Result |
|---|---|
| Automated tests | 523 pass: 296 for the server and 227 for the app |
| Real Sarvam with Prism, typed sentences | 121 of 127 right. The other 6 got a question, and nothing wrong would have been saved |
| Real voices, or a phone | Not tested |

## Joining the two branches

Don't merge one over the other without reading: both change `understand.ts`, `llm.ts`,
`prism.ts`, `check.ts`, `voice.ts`, `VoiceBar.tsx` and `commands.ts`.

We suggest starting from `voice-server-improvements`, because it's already on GitHub, and
adding problems 3, 4, 6 and 8 from `voice-set-fixes`. Decide problem 2 first. Then run both
sets of tests and the real-Sarvam sentences.
