# What we learned testing Inko with Sarvam

Inko is a voice-first gym tracker. You say "Bench 60 kilo, 8 reps", and it saves
the set and says it back. Saaras V4 hears you, Sarvam 105B picks the action, our
own code checks it, and Bulbul V4 Flash speaks the reply.

Started 26 Dec 2026, from the `voice-app` branch. **Keep it up to date:** when
testing finds a problem, add it here with its fix, in the same pull request. If it
isn't fixed yet, add it to "Not solved yet".

## Problems we found and fixed

### Saaras V4: hearing

| Problem | Fix |
|---|---|
| The exercise name was lost when someone spoke before the mic was ready | The button shows "Wait…" until recording has really started |
| The last word was cut off when Stop was tapped too early | Recording continues for 0.4 seconds after Stop |
| "Lat pulldown" sometimes came back as "Lat pull down", so our checks missed it | We ignore spaces and hyphens when matching exercise names |
| "Decline dumbbell press" wasn't in our list, so Inko asked "Which exercise?" every time | We added it with 70 other common exercises, 121 in all |
| Saaras takes 50 hint words, and we now have 121 names | The exercises in the workout go first, then the names that are hardest to hear. Not yet tested with real voices |

### Sarvam 105B: understanding

| Problem | Fix |
|---|---|
| After a bench set, "Bench 70 kilo" changed the saved set instead of adding a new one | Our code spots this and asks 105B again without mentioning the last set. If it still isn't clear, Inko asks the person |
| "Plank 60 seconds" was saved as 60 reps of bench while Inko was waiting for bench reps | A different exercise name now always means a new set, and seconds are never saved as reps |
| "10 count, sorry, 5 count" could keep both numbers | Our code looks at the numbers on each side of the correction word. If both were kept, Inko asks |
| A model could return a number nobody said | Every number must be in the person's sentence, or it isn't saved |
| "Single rep" was refused, although Saaras heard it correctly, because our word list didn't have "single" | We added it, every Hindi number up to 100, and Telugu, Tamil and Kannada numbers (`numberWords.ts`) |
| "Twelve and a half kilo" lost its weight without a warning | We read halves and "point five". The 12 alone no longer counts as said, so it can't be saved by mistake |

We first tried to fix the "Bench 70 kilo" problem with one more line in the prompt.
In our next test run other sentences went wrong, so we removed it and used code.

### Prism: double-checking

| Problem | Fix |
|---|---|
| "Squat 80 kilo", said first in a workout, was refused, so Inko never asked for the reps. After another set it worked, so our test sentences missed it | We skip Prism when no set has its reps yet. In 13 cases on the real API, none was refused |

### Bulbul V4 Flash: speaking

| Problem | Fix |
|---|---|
| "60 kg × 8" was read as "sixty kilogram times eight" | Each reply has a separate spoken form: "60 kilos, 8 reps" |
| Inko could record its own voice | Tapping the mic stops the voice first |
| Safari on iPhone blocks sound that starts by itself | The mic tap unlocks one audio player, which plays every reply. Not yet tested on an iPhone |

### The app

| Problem | Fix |
|---|---|
| The Sarvam key would be visible inside the app | The key stays on our server, and the app never contacts Sarvam directly |
| A lost connection or a busy server would lose the clip | The clip is kept, and a Retry button sends it again |
| The keypad accepted 999999 kg | It stops at 600 kg and says why |
| An edit made while data was syncing could be lost | It is sent again with the latest version |
| An iPhone couldn't reach the servers on the Mac | The Mac's firewall was blocking `node` and `workerd`. We allowed both while testing |
| An app left open during an update would go silent, because it doesn't send a voice | The server uses the male voice when none is sent |
| `inko-web.pages.dev` belongs to another website | Our Cloudflare project is called `inko-gym`. The deploy command now uses that name and always updates the live link |
| Expo Go on the iPhone asked us to sign in | The Mac and the iPhone need the same Expo account. Our [iPhone guide](../guides/RUN_ON_IPHONE.md) covers both |

### Login and protecting our Sarvam credits

| Problem | Fix |
|---|---|
| Anyone who found the voice server could spend our credits | It now needs a signed login token, and has daily limits for each person and for everyone |
| Two requests at the same moment could both take the last use of the day | One counter on Cloudflare counts them all. In a test with a limit of 3, five requests sent together gave exactly 3 through |
| Syncing and voice could each make a guest on a new phone | They share one sign-in |
| With no internet, an expired login looked like no login, so a new guest could replace the old one | The app now tells these apart, and never turns an account into a guest |
| A guest was made before the person could choose "Sign in" | Nothing is sent until the welcome screen is done |
| Safari doesn't support one of the headers our web database needs | We use `require-corp` instead of `credentialless`. It works in a Chromium browser. Not yet tested in Safari |

## Results

| Test | Result |
|---|---|
| Speech clips, clear or with moderate noise: were all numbers right? | 24 of 24 |
| Speech clips with very loud noise | 4 of 8 |
| 105B, everyday sentences | 38 of 40, with no wrong data saved |
| 105B, a new set straight after another | 19 of 19 |
| 105B, corrections we never tuned for | 6 of 8, with 1 that would save wrong data |
| 105B and Prism together, all 79 sentences | 76 right, 3 asked again, none that would save wrong data. See [PRISM.md](PRISM.md) |
| Automated tests | 210 for the server and 116 for the app, all passing |

The speech clips are computer-generated voices in Hindi, Tamil and English. The
105B sentences were typed text, sent to the real API.

## Not solved yet

- **Prism doubts "saadhe" in English letters.** In "saadhe barah kilo" (12.5), our code and
  105B get the number right, but Prism scores it below 0.15, so Inko asks again. "साढ़े सात"
  works, and so does "साढ़े 7".
- **Number words in six languages.** We read digits in every Indian script, but not the words
  in Malayalam, Marathi, Bengali, Gujarati, Punjabi or Odia. Inko asks for the reps. A
  missing weight is left empty, or stays as planned, without a warning.
- **A longer exercise list makes 105B ask a little more often.** With 121 exercises instead
  of 50, "Deadlift 100 kilo, nahi, 120 kilo 5 reps" was asked again in 3 of 3 runs, and in
  0 of 2 before. Over the two hardest groups, 74 of 81 answers were right, against 53 of 54
  before. None would have saved wrong data. All 15 new exercise sentences were right.
- **Login on Android.** Login works on our real Supabase project in a browser and on an
  iPhone with Expo Go (27 Dec 2026). We still need to test it on an Android phone.
- **Two devices don't update each other.** A workout logged on the phone didn't show in a
  browser that was already signed in. Inko downloads only when you sign in.
- **Only one browser tab works at a time.** A second tab shows "Couldn't open Inko's data",
  because the browser gives our database file to one tab. Closing the other tab fixes it.
- **Emails aren't confirmed yet.** "Confirm email" is off, because Supabase's own email
  service only writes to our team. Someone could sign up with an email that isn't theirs.
  The fix is our own email service, which "forgot password" needs too. Once the real owner
  uses Google, that password stops working (`..._google_accounts.sql`).
- **Corrections in the middle of a sentence.** "Bench 60 இல்ல 70 kilo, 5 reps" was
  sometimes saved as two sets. The same sentence can get different answers on
  different runs, even with temperature 0. Inko shows what it saved, with Undo.
- **Very loud gyms.** Half of our loudest clips were misheard, so the voice test
  page warns about noise. The app doesn't have this warning yet.
- **Real people.** We still need to test with real voices in a real gym.

## Feedback for Sarvam

1. **Rate limits.** Our test runs were refused although we started fewer than the
   documented 60 requests a minute. We don't know why. A `Retry-After` header, or
   one showing how many requests are left, would help.
2. **Bulbul and gym units.** Reading "60 kg × 8" as "60 kilos, 8 reps" would save
   apps from writing a separate spoken text.
3. **What worked well.** Saaras handled Hindi and English in one sentence, and
   105B's tool calling gave us actions our code could check. Replies from Bulbul
   arrived in under a second in our tests.
