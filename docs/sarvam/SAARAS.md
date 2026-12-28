# How Inko uses Saaras, and how we improved it

Saaras V4 is Sarvam's speech-to-text model. In Inko it turns a spoken set, such
as "Bench 60 kilo, 8 reps ho gaye", into text. Sarvam 105B then works out what to
do with that text.

**In short:** Saaras was accurate on clear audio. Most of our mistakes came from
how the voice was recorded, so that is what we improved.

## How it works

```
Microphone -> Inko server -> Saaras V4 -> text -> Sarvam 105B -> action
```

The Sarvam key stays on the server, so nobody can copy it from the app.

| Setting | Value | Why |
|---|---|---|
| `model` | `saaras:v4` | The current model, and the one that accepts hint words |
| `mode` | `codemix` | Made for mixed speech such as Hinglish |
| `language_code` | The person's choice, or `unknown` | Sarvam says accuracy improves when it is set |
| `keyterms` | 50 exercise names: the ones in the workout first, then "Bench", then the ones hardest to hear | Helps with words like "lat pulldown". We have 123 names and Saaras takes 50 |

Code: [saaras.ts](../../apps/api/src/sarvam/saaras.ts)

## Problems we found and fixed

| Problem | Cause | Fix |
|---|---|---|
| Clips were sent without their audio format | Chrome reports the format only after recording starts | Read the format when recording ends |
| Silence showed "Sarvam is busy" | Saaras leaves out the language when it hears nothing | Accept that, and say "No speech heard" |
| The exercise name was lost | The first word was spoken before the mic was ready | Show "Wait…" until recording has started |
| Reps were sometimes lost | Stop was tapped during the last word | Keep recording for 0.4 seconds after Stop |
| Wrong numbers in loud places | The background was almost as loud as the voice | Show a sound level, and warn the person |
| The button could stay on "Wait…" | The mic stopped sending sound | Give up after 3 seconds and explain |
| "fortyfive" wasn't read as 45 | Saaras sometimes joins number words | Our number reader now splits them |

## What we tested

We made 24 short gym clips in Hindi, Tamil and English with Sarvam's Bulbul
voices. Eight of them had moderate background noise. Then we damaged eight clear
clips in six ways. A clip passes if every weight, rep and set count is right and
no other number was added. For the method and every result, see the
[speech benchmark](../../benchmarks/speech/README.md).

| Recording | Numbers right |
|---|---|
| Clear, or with moderate noise | 24 of 24 |
| Quiet | 8 of 8 |
| Fast speech | 8 of 8 |
| Bluetooth quality | 8 of 8 |
| First word cut off | 7 of 8, and the exercise name was usually lost |
| Last word cut off | 7 of 8 |
| Very loud noise | 4 of 8 |

### Would another Sarvam product be better?

In very loud noise, which was the hardest test:

| Option | Numbers right |
|---|---|
| **Saaras V4, our setup** | 4 of 8 |
| Saaras V4 without hint words | 4 of 8 |
| Dictate | 4 of 8 |
| Saaras V3 | 3 of 8 |

Nothing did better, so we kept Saaras V4 and improved the recording. Dictate also
tied with Saaras on the other six kinds of recording in the benchmark.

### When does the noise warning appear?

We compared how loud the voice was against the background:

- Clips with very loud noise had a gap of 4 to 7 dB. Half of them were misheard.
- Clips with moderate noise had a gap of 13 dB or more. All of them were right.

The warning appears when the gap is below 10 dB.

## A second safety check

If a weight or rep count from 105B isn't in the text from Saaras, our code drops
it. This can't catch a number that Saaras itself misheard, so the app must always
show the weight clearly and make it easy to fix.

Code: [check.ts](../../apps/api/src/actions/check.ts)

## What we don't know yet

- **Real voices.** All the clips above are computer-generated. We still need
  people with different accents, in a real gym.
- **How much the recording changes help.** We checked in a browser that they work,
  but haven't measured before and after with real people.
- **"Saath" (60) and "saat" (7).** One other computer voice, from macOS, was heard
  as 7 instead of 60. Every Bulbul voice we tried was heard correctly.
- **Choosing a language.** It made no difference on our clear clips. It may help
  with real accents.

## Tips for speaking to Inko

1. Choose your language.
2. Wait until the button says "Stop" before you talk.
3. Hold the phone close, especially when music is playing.
4. Check the weight on screen.
