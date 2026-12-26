# Speech benchmark: Saaras and Dictate

How well do two Sarvam products hear the numbers in a gym sentence when the
recording is bad? We tested both on the same 56 clips on 26 December 2026.

**In short:** they tied. Both were accurate except when a word was cut off or the
noise was very loud. That is why we kept Saaras and improved the recording.

## Results

| Recording | Like in real life | Saaras V4, language detected | Saaras V4, language given | Dictate, language given |
|---|---|---|---|---|
| Clear | A quiet room | 8 of 8 | 8 of 8 | 8 of 8 |
| Quiet | Phone far away | 8 of 8 | 8 of 8 | 8 of 8 |
| Fast speech | Talking in a hurry | 8 of 8 | 8 of 8 | 8 of 8 |
| Bluetooth quality | A basic headset mic | 8 of 8 | 8 of 8 | 8 of 8 |
| First word cut off | Talking before the mic is ready | 7 of 8 | 7 of 8 | 7 of 8 |
| Last word cut off | Tapping Stop too early | 7 of 8 | 7 of 8 | 7 of 8 |
| Very loud noise | A very noisy gym | **4 of 8** | **4 of 8** | **4 of 8** |

Every sentence we got back is in [results.json](results.json).

## How we tested

1. Sarvam's Bulbul voices spoke 8 clips: 5 Hindi, 2 English and 1 Tamil.
2. We damaged each clip in six ways with ffmpeg. That makes 48, plus the 8 clear
   ones.
3. We sent every clip to each option, with our 42 exercise names as hints.
4. A clip is right only if every weight, rep and set number was heard and no
   other number was added.

## Examples of mistakes

| Recording | Said | Heard |
|---|---|---|
| Very loud noise | Squat **70** kilo, 5 reps, 3 sets | Saaras: "Squat **17** kilo, 5 reps, 3 sets." |
| Last word cut off | Bench 60 kilo, **8 reps** | Both: "Bench 60 kilo." |
| First word cut off | Squat **70** kilo, 5 reps, 3 sets | Saaras: "**50-70** kg, 5 reps, 3 set." Dictate: "**570** kg, 5 reps, 3 set." |

## What this doesn't show

- **Real people.** Every voice is computer-generated.
- **A real gym.** The noise is a steady hiss, not music or people talking.
- **Exercise names.** Only numbers are scored. With the first word cut off, the
  exercise name was usually lost even when the numbers were right.
- **Corrections,** such as "10 count, sorry, 5 counts". Fixing these is what
  Dictate is made for, so it may do better there.
- **Small differences.** With 8 clips in each row, one clip more or less doesn't
  prove that one option is better.

## Run it yourself

You need ffmpeg, and a Sarvam key in `apps/api/.env`.

```bash
npm run bench:speech
```

This uses a few rupees of Sarvam credits and replaces `results.json`. The audio
isn't in this repo, because Sarvam's terms limit sharing generated audio as
separate files. The script makes new clips the first time, so your scores may
differ by a clip or two.
