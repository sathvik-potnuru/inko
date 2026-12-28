# Plan: Inko speaks its replies

Written 26 Dec 2026. Branch: `spoken-replies`, started from `voice-app-ui-test`.

**Status:** steps 1 to 6 are built. The voice has been tried on an Android phone. An
iPhone and a real gym are still to do (step 7).

**Goal:** you say a set, and Inko says the result back in your language, so you
don't have to look at the phone between sets.

## What exists and what's missing

| Part of a reply | Today |
|---|---|
| Deciding what to say | Done. `voice.ts` and `voiceText.ts` write it in English, Hindi or Telugu, and `moreVoiceText.ts` in eight more languages |
| Showing it | Done. A card above the mic |
| Saying it aloud | This plan |

So we don't need another AI step. Our code already writes the sentence, and
Bulbul only reads it out. That also means Inko can't say a wrong number.

## How it will work

```mermaid
flowchart LR
    apply["voice.ts<br/>saves the set, writes the reply"] --> card["Card on screen<br/>shown straight away"]
    apply --> post["App sends the spoken text<br/>POST /v1/speech"]
    post --> server["Inko server<br/>adds the secret key"]
    server --> bulbul["Bulbul V4 Flash"]
    bulbul --> play["App plays the MP3"]
```

- The set is saved and shown first. The voice never delays it.
- If the voice fails or takes over 5 seconds, nothing is said. The card is still there.
- The app sends the text, because the reply is written on the phone.

## What we measured

Eight short replies through Bulbul on 26 Dec, one run each from a laptop. We then
sent the audio to Saaras to see what it heard.

| Check | Result |
|---|---|
| First sound arrives | 0.17 to 0.42 s |
| Whole clip arrives | 0.39 to 0.86 s |
| English, Hindi and Telugu, mixed with gym words | All words and numbers came through |
| `62.5` | Read correctly |
| `60 kg × 8`, as shown on screen | Read as "sixty kilogram **times** eight" |

The last row is why the spoken text must differ from the screen text.

**Cost:** ₹20 per 10,000 characters, so about ₹0.08 for a 40-character reply.
The pay-as-you-go limit is 150 requests a minute.

## Decisions

| Topic | Choice | Why |
|---|---|---|
| Model | `bulbul:v4-flash` | Newer, faster and cheaper than v3. It must be named, because the default is v3 |
| Request | `POST /text-to-speech/stream`, MP3, 24 kHz, 64k | We always have the full sentence, so no WebSocket |
| Playing | Download the whole clip, then play | It arrives in under a second, and works the same on phone and web |
| Numbers | `enable_preprocessing: true` | Sarvam recommends it for numbers |
| Speed | `pace: 1.15` | At the normal pace a reply took 4 to 6 s. This is about 15% shorter, and every word was still heard correctly |
| Voice | Chosen in Me. Male: `shubh_hi_customer`, and `charan_te_companion` for Telugu. Female: `aparna_hi_customer`, and `sravani_te_companion` for Telugu. The other languages have their own, in `bulbul.ts` | English and Hindi share a speaker, so Inko sounds like one person. Its Hindi fits either voice |
| On or off | "Spoken replies" in Me, on by default | Some people won't want a talking phone |

### What Inko says aloud

| Situation | Spoken? |
|---|---|
| Set saved, fixed or removed by voice | Yes |
| A question, such as "How many reps?" | Yes |
| Not heard or not understood | Yes |
| Server can't be reached, or Sarvam is busy or unavailable | No, the voice would fail too |
| Undo button | No, you're already looking at the screen |

### Screen text and spoken text

| Screen | Spoken |
|---|---|
| Flat barbell bench, 60 kg × 8. Set 2. | Flat barbell bench, 60 kilos, 8 reps. Set 2. |
| Flat barbell bench, 60 kg. कितने reps थे? | Flat barbell bench, 60 kilo. कितने reps थे? |

## Steps

| # | Step | Files | Done when |
|---|---|---|---|
| 1 | Server speaks a sentence | new `apps/api/src/sarvam/bulbul.ts`, `apps/api/src/index.ts`, `packages/shared/src/commands.ts` | `POST /v1/speech` with `text` and `lang` returns an MP3. Empty text, over 500 characters or an unknown language is refused. Tests need no key |
| 2 | Spoken wording | `apps/mobile/src/lib/voice.ts`, `voiceText.ts` | Every result has `speech` next to `message`. Tests prove it has the same numbers and never contains "×" or "kg" |
| 3 | Player | new `apps/mobile/src/lib/speaker.ts` and `speaker.web.ts`, `voiceApi.ts` | A clip plays on web and Android. A new one, or `stop()`, cancels the old one |
| 4 | Connect the mic bar | `apps/mobile/src/components/VoiceBar.tsx` | Say a set, see it, hear it. Tapping the mic silences Inko at once, so it never records itself |
| 5 | Setting | `store.ts`, `db/persist.ts`, `me.tsx` | Turning it off stops the sound and the requests, and survives a restart |
| 6 | Docs | `README.md`, `CONTEXT.md`, `docs/sarvam/FLOW.md` | Bulbul is listed as working |
| 7 | Try it for real | none | Checked in Chrome, on an Android phone and on an iPhone in Safari, with music playing |

Steps 1 and 2 don't depend on each other. If time is short, 1 to 4 are enough for
the demo.

## Things that could go wrong

| Risk | What we do |
|---|---|
| **iPhone Safari blocks sound** that starts after a network wait | Unlock one audio element when the mic is tapped, and reuse it. expo-audio makes a new element for each clip on web, so the web version needs its own small player |
| Inko hears itself | Stop playback before the mic opens |
| An old reply plays after you've moved on | Each reply has a number. Only the newest may play |
| iPhone app plays through the earpiece, or quietly | Turn recording mode off before playing |
| Gym music drowns the reply | Lower other apps' sound while Inko talks (`duckOthers`) |
| Someone uses `/v1/speech` to spend our credits | A 500-character limit, and the same login check and daily limits as `/v1/commands` |

## Not in this plan

- Spoken workout summary. It's a good next step: 105B writes it, then this same
  route speaks it.
- A native speaker's check of the eight languages added on 28 Dec 2026.
- The buddy call.
- Login and daily limits for the server. They are built now: see
  [LOGIN_AND_DEPLOY.md](LOGIN_AND_DEPLOY.md).
