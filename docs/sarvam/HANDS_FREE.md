# How hands-free works in Inko

Hands-free lets someone log sets by talking, without touching the phone. The phone
notices when they start and stop talking, sends that clip, says the reply, and
listens again.

**In short:** we never stream sound to Sarvam. The phone records short clips and sends
one only after hearing something clearly louder than the room. It compares loudness. It
doesn't recognise words or know whose voice it is.

**Status:** built, on Android and web. Speech detection with an AI model is an idea, not built.

## How it works

Hands-free is the normal mic button, pressed by code instead of a finger.

```mermaid
flowchart TD
  A[Mic opens] --> B{SpeechGate: is someone talking?}
  B -- "No, for 12 seconds" --> C[Delete the clip. Nothing is sent]
  C --> A
  B -- "Yes, then quiet for 1.5 seconds" --> D[Send the clip to our server]
  D --> E[Saaras, Sarvam 105B, our checks, Prism]
  E --> F[Fill in the set, or ask]
  F --> G[Inko says the reply. The mic stays closed]
  G --> A
```

The mic opens when hands-free is on and Inko isn't recording, thinking or talking. That
one rule makes the loop, and it stops Inko from recording its own voice.

### Turning it on and off

| On | Off |
|---|---|
| The headset button in a workout | The same button |
| "Start hands-free" on Home | Saying "stop listening", also in the 10 Indian languages |
| The switch on the sign-in pages, for every workout | Leaving the workout, or the app going to the background |
| | No internet, no login, the daily limit, or a microphone problem |
| | 4 clips in a row that weren't useful |

The sign-in switch only asks for the microphone. Inko never listens on those pages.

### What you can say besides sets

| Say | What happens |
|---|---|
| "No, incline bench", "ये वाली exercise नहीं" | The last set moves to the right exercise, or Inko asks which one |
| "Skip rest", "रेस्ट स्किप करो", "రెస్ట్ ఆపు" | The rest ends |
| "30 seconds more", "30 second aur", "ఇంకో 30 సెకన్లు" | The rest gets longer. "15 seconds less" makes it shorter |
| "Start rest", "rest for 2 minutes" | A rest starts |
| "Next exercise", "अगली exercise", "తర్వాతి exercise" | The next exercise opens, and Inko says its name |
| "Previous exercise", "पिछली exercise" | The one before opens |

## How SpeechGate tells speech from noise

The phone checks the loudness 10 times a second. Loudness is in decibels: 0 is the
loudest, and −60 is very quiet. The person is usually closer to the phone than the
noise is, so their voice is louder.

1. **Learn the room.** The first reading is the room's level. It drops at once when the
   room gets quieter, and rises slowly when it gets louder, so a voice doesn't become
   "the room". It doesn't rise while someone is talking.
2. **Draw a line 10 decibels above the room.** Only louder sounds can be speech.
3. **Wait for about 0.3 seconds above the line.** A quick plate drop is shorter.
4. **End after 1.5 seconds below the line.** "60 kilo… 8 reps" has shorter pauses.

For example, in a gym at −32 the line is −22:

```
−15 |          ██████  ████            <- the person
−22 |- - - - - - - - - - - - - - - -   <- the line
−32 |▂▂▂▂▂▂▂▂▂▂      ▂▂    ▂▂▂▂▂▂▂▂   <- the gym
              start        1.5 s -> send
```

## What keeps noise away from Sarvam

| Protection | What it does |
|---|---|
| Nothing above the line for 12 seconds | The clip is deleted on the phone |
| Mic closed while Inko thinks or talks | Only one clip is handled at a time |
| 29 seconds at most | One clip can't go on forever, and Sarvam refuses clips over 30 seconds |
| 4 useless clips in a row | Hands-free turns itself off |
| 60 commands a day for each person | Our server refuses more before calling Sarvam |

If noise does get through, it usually isn't saved. It may have no words, or not be about
a set, and a number nobody said is never saved.

## Settings we chose, and why

| Setting | Value | Why |
|---|---|---|
| `ABOVE_ROOM` | 10 decibels | Works in quiet and noisy rooms, because it's measured from the room |
| `START_MS` | 250 ms | Ignores short bangs. We check every 100 ms, so it takes about 300 ms |
| `END_MS` | 1500 ms | Long enough for a pause in the middle of a set |
| `QUIET_CLIP_MS` | 12 seconds | Throws away silence |
| `MAX_MISSES` | 4 | Stops before other people's talk uses up the day's limit |

## What we tested

We ran these loudness levels through the real `SpeechGate` code. They are made-up
levels, not recordings.

| Sound | Room | Result |
|---|---|---|
| A set at −15, with a 1-second pause in the middle | −32 | One clip, ended 1.5 seconds after the last word |
| Gym hum at −30 | −32 | Ignored |
| A bang of 0.2 seconds | −32 | Ignored |
| A bang of 0.4 seconds | −32 | **Taken for speech** |
| Music that starts suddenly at −32 | −50 | **Taken for speech**, up to the 29-second limit |
| The same music in the next clip | −32 | Ignored, because it's now "the room" |
| Steady noise at −8 | Any | **Taken for speech**, every time |
| A soft voice at −25 | −32 | **Missed** |

`speechGate.test.ts` has 5 automated tests. The full loop has none, and we haven't
measured hands-free with real voices in a gym.

## Known limits

- **It can't tell the person from a friend.** If someone nearby says a clear set, it
  could be saved. Undo removes it.
- **Noise can use the daily limit.** Every clip sent counts, even one with no words.
- **Soft voices and very short answers** can be missed.
- **"Stop listening" needs the internet,** because the server turns it into text. The
  button always works.

## What could make it better

| Idea | Helps with | Doesn't help with |
|---|---|---|
| A speech detection model on the phone, such as Silero VAD | Machines, bangs, sudden noise | A friend's voice |
| A wake word, such as "Inko, 60 kilo 8 reps" | Other people talking | Soft voices |
| Earphones with a mic near the mouth | Soft voices, loud rooms | |

Real voice assistants use a wake word, and many voice apps use speech detection. For the
hackathon we chose loudness: it's small, free, and sends nothing while the room is steady.
We'd test in a real gym before adding more.

## Code

| File | Job |
|---|---|
| [speechGate.ts](../../apps/mobile/src/lib/speechGate.ts) | Decides when someone starts and stops talking |
| [useClipRecorder.ts](../../apps/mobile/src/lib/useClipRecorder.ts) | Records, and uses the earphones' mic on Android |
| [VoiceBar.tsx](../../apps/mobile/src/components/VoiceBar.tsx) | Runs the loop, the messages and the rules for turning off |
| [speak.ts](../../apps/mobile/src/lib/speak.ts) | Says the replies |
| [useStartWorkout.ts](../../apps/mobile/src/lib/useStartWorkout.ts) | Opens a workout already listening |
