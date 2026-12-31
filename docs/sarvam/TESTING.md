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
| Saaras takes 50 hint words, and we now have 123 names | The exercises in the workout go first, then the names that are hardest to hear. Not yet tested with real voices |
| "बेंच 65 किलो, 8 reps" was saved as Decline barbell bench. Saaras wrote "Decline 65 kg" or "दे 65 kg", because no hint word began with "Bench" | "Bench" is now a hint of its own. All 7 computer-made clips (Hindi, Telugu, Tamil, English) were heard right with 4 different workouts, and "decline bench" still was too |

### Sarvam 105B: understanding

| Problem | Fix |
|---|---|
| After a bench set, "Bench 70 kilo" changed the saved set instead of adding a new one | Our code spots this and asks 105B again without mentioning the last set. If it still isn't clear, Inko asks the person |
| "Plank 60 seconds" was saved as 60 reps of bench while Inko was waiting for bench reps | A different exercise name now always means a new set, and seconds are never saved as reps |
| "10 count, sorry, 5 count" could keep both numbers | Our code looks at the numbers on each side of the correction word. If both were kept, Inko asks |
| A model could return a number nobody said | Every number must be in the person's sentence, or it isn't saved |
| "Single rep" was refused, although Saaras heard it correctly, because our word list didn't have "single" | We added it, every Hindi number up to 100, and Telugu, Tamil and Kannada numbers (`numberWords.ts`) |
| "Twelve and a half kilo" lost its weight without a warning | We read halves and "point five". The 12 alone no longer counts as said, so it can't be saved by mistake |
| "12 kilos, 8 reps" got "Which exercise?", even on that exercise's page | The app never told the server which exercise was open. Now it does |
| "12 kilos, 8 reps" sometimes changed the first set instead of adding the second | A finished set changes only with a word like "no", "sorry" or "tha". Numbers alone are the next set |
| Inko asked for the reps, the person typed them, and their next set was taken as the answer. It replaced the first set every time | The app looks at the workout before saying it's still waiting |
| 105B swapped "12 kilos, 8 reps" to 8 kg and 12 reps | The word beside a number decides what it is |
| "No, incline bench" and "not this exercise" got "I didn't get that": only 1 of 32 ways to say it worked, across 11 languages. When it did, the app said to tap Undo and start again | 105B gets a small question of its own when a sentence has a word such as "no" or "change", and the app moves the set. All 40 of our test sentences are right now, typed and not spoken |
| In "3 sets of 10, 12 kilo", 105B took the 10 for a weight, or split "3 sets of 10" in two, so Inko asked | A number after "sets of" is the reps, unless "kilo" follows it. One count, one number of reps and at most one weight are always one entry |
| After a set, "galat, 65 kilo tha" and "नहीं नहीं, इसको हटाओ" got "Which exercise?" | 105B says "wrong exercise" too easily. If the sentence has only a number, or asks to remove the set, our code reads it as usual |
| "Second set 60 kilo, 8 reps" got "I didn't get that" | "Second set" is left out too when it's the next set, also in Hindi and Telugu |
| "12 kilos, 8 reps, set 2" was read as two sets | Our code leaves out "set 2" when it's the number of the next set |
| A bare "135" from someone who uses pounds was saved as 135 kg | The app sends the person's unit |
| Adding Treadmill and Cycling to 105B's list made "Squat 100 kilo 5 reps 3 sets" go wrong in 2 of 6 runs, against 0 of 6 before | Cardio is left out of that list, because voice can't save time yet. The request is exactly the same as before |
| "How are you doing?" got "I only track workouts". It's close to "How am I doing?", and Saaras may hear one for the other. "How's it going" failed in all 11 languages, and "How am I doing this week?" in Marathi | The small question for unknown questions, asked only when 105B finds nothing to do, now knows "how's it going". Typed to the real service in two runs, all 36 versions gave the person's week. The weather, a friend and how to squat still don't. The sentences aren't checked by native speakers |

We first tried to fix the "Bench 70 kilo" problem with one more line in the prompt.
In our next test run other sentences went wrong, so we removed it and used code.

- **Questions were read as if they were sets.** "Ask Inko" used the same steps as the mic in a
  workout. Of 25 typed sentences only 6 were sorted correctly, and "How was last week?" was answered
  with *this* week. Our first tests missed it, because they used only questions of the kinds it knew.
  Now those questions have their own small 105B question with ten kinds and more times. On 18
  sentences it had never seen it sorted 16 correctly. After fixing what we found, 46 of all 47 were
  right, but we had seen those by then, so expect a little less with new ones. Repeat it with `node benchmarks/ask/run.mjs ask`.
- **105B miscounts time.** "Last 2 months" became last month, and "last Friday" the last 3 days. Our
  own code now reads these in English. In Tamil and Telugu a span or "last Friday" can still be
  wrong, so the answer always shows the time it used.

### Prism: double-checking

| Problem | Fix |
|---|---|
| "Squat 80 kilo", said first in a workout, was refused, so Inko never asked for the reps. After another set it worked, so our test sentences missed it | We skip Prism when no set has its reps yet. In 13 cases on the real API, none was refused |
| After a set logged by touch, "12 kilos, 8 reps" was refused every time, because no exercise was named | We tell Prism which exercise is open, but only if it isn't the last one said. Three right entries went from below 0.08 to 0.40 or more, and the wrong ones stayed below 0.07 |

### Bulbul V4 Flash: speaking

| Problem | Fix |
|---|---|
| "60 kg × 8" was read as "sixty kilogram times eight" | Each reply has a separate spoken form: "60 kilos, 8 reps" |
| Someone speaking Tamil, or seven other languages, got an English reply | Inko has replies and a male and female voice in all 11 languages. We played one reply with each of the 16 new voices to Saaras, and every number came back right |
| Odia is `or` in the app and in Bulbul's voice names, but Sarvam's API wants `od-IN` | The server changes the code before it asks Bulbul |
| Sarvam's docs don't say which voices are male or female | We measured how high each voice speaks. Punjabi has no female voice, so the Hindi one reads it |
| Inko could record its own voice | Tapping the mic stops the voice first |
| The mic opened by itself for an answer, but never turned off after it. A mic that has just opened gives a moment of pure silence. Inko learned that as "the room", so the room's own sound then counted as speech until the 29-second limit | Pure silence is ignored, and the room is learned again while someone talks (`speechGate.ts`). In 1,120 computer-made runs (7 clips, 5 noise levels) the old code got stuck in 430 and the new one in none, and it cut nobody off. Also right in Chrome with a recorded voice as the mic. Not yet tried in a real gym |
| Safari on iPhone blocks sound that starts by itself | The mic tap unlocks one audio player, which plays every reply. Not yet tested on an iPhone |

### Commands about rest and pages

| Problem | Fix |
|---|---|
| Hands-free sometimes never noticed a short sentence, and sent it after 12 s or not at all. A tiny gap between two words restarted the count of loud time. With recorded clips, a short one was noticed 61% of the time in a quiet room | Loud time now adds up across gaps under 0.3 s: 100% in a quiet room. In made-up gym noise the shortest clip is still missed most of the time (13% noticed) |
| Hands-free could log sets, but skipping the rest or opening the next exercise still needed a tap. We noticed it when we compared Inko with another gym app | Our own rules read these commands right after Saaras, without 105B |
| "Complete the rest" got "How many? Say the whole set again", because our list didn't have "complete" and 105B knows nothing about the timer | We added more words for ending a rest. If a sentence is about the timer but we can't read it, Inko now says which words work |
| "रेस्ट हटाना है" (remove the rest) was read as undo, which would have removed the last set | When a sentence is only about the timer, nothing 105B picks can change a set |
| "No, start the rest for 35 seconds" wasn't accepted because of the word "No" | If a sentence names the rest, other words are fine now, unless it has a set, an exercise, a "don't" or a question in it |
| During the rest, `main` read "15 kilos, 8 reps" as a change to the set just done, and this branch read it as the next set | Numbers alone are always the next set. The last set changes only with a word like "no", "sorry" or "tha" |
| `main` stopped sending today's sets to 105B. After the merge, sentences that correct themselves went wrong: "3 sets, I mean 4 sets of squats" became a goal (30 of 36 right, against 24 of 24 before) | We send them again: 36 of 36 right. Our line about the open exercise keeps sets off the other exercises |
| "35 pounds, 10 reps" could be saved as 35 kg when 105B split it in two and left the unit out | Our code takes the unit from the sentence |
| "Reduce the rest to 20 seconds" took 20 seconds away | "To" sets the time, and "by" changes it |
| "do" means both "two" and "give" in Hindi, so "30 second aur do" had a number too many | At the end of a sentence it counts as "give" |
| An app that isn't updated would take a new kind of action for "undo" and remove the last set | The server sends these apart from actions, so an older app says it didn't understand |

### The app

| Problem | Fix |
|---|---|
| Without a routine, the page jumped to "Add an exercise" after every spoken set, because each one adds a single row and the exercise looked finished | It stays on that exercise unless another one is planned |
| "Face pull 25 kilo, 10 reps" was saved, but the screen went back to bench, which had a set with no reps yet | It never goes back to an exercise that was started. It moves on only when a planned one is finished |
| A set said without its weight was ticked with an empty weight | Inko asks "How many kilos?" and ticks it after the answer |
| The Sarvam key would be visible inside the app | The key stays on our server, and the app never contacts Sarvam directly |
| A lost connection or a busy server would lose the clip | The clip is kept, and a Retry button sends it again |
| Search missed "pull ups", "lat pull down", "abs", "benchpress" and "dumbell" | It compares letters without spaces, hyphens or plurals, knows everyday words for a muscle, and allows a spelling mistake when nothing else fits |
| In a first workout, the weight had to be typed again for every set | The next sets show the weight from the set before, and ticking saves it |
| A workout seemed to have only one set, because the picture pushed sets 2 and 3 off the screen | The picture now takes only the height the sets leave |
| There was no cardio | Treadmill and Cycling, in minutes |
| The keypad accepted 999999 kg | It stops at 600 kg and says why |
| An edit made while data was syncing could be lost | It is sent again with the latest version |
| An iPhone couldn't reach the servers on the Mac | The Mac's firewall was blocking `node` and `workerd`. We allowed both while testing |
| An app left open during an update would go silent, because it doesn't send a voice | The server uses the male voice when none is sent |
| `inko-web.pages.dev` belongs to another website | Our Cloudflare project is called `inko-gym`. The deploy command now uses that name and always updates the live link |
| New people saw empty charts and couldn't tell what Inko does | **Try the demo**, before sign-in: 8 weeks of sample workouts and a guide. It's kept apart from real data (`test/demo.test.ts`) |
| The demo's first sample data had 122 records in 30 days, because every weight went up every week | Only the big lifts go up, and slowly. A test keeps the records of a month below 45 |
| "Hook timed out" in a database test (`board.sql.test.ts`), with nothing wrong in it | The computer was running six checks at once. Run the app's tests in two halves: `npx vitest run --shard=1/2` and `2/2` |
| Right after a deploy, the test site stayed on the loading spinner. Cloudflare answered some new script files with the web page instead | Nothing was wrong in the build. A minute later every file was right and a reload fixed it. Wait a minute after a deploy before opening the site |
| The demo's guide felt forced, and "Ask how it's going" could never be ticked after Finish. Its tip said to open Progress, but that counted only during a workout, and our test expected exactly that | Small tips that point at the real buttons, each with Skip. Opening Progress from that tip always counts (`test/guide.test.ts`) |
| On a laptop, a tip about Progress pointed nowhere, because the phone's hidden tabs had the same name | Only the menu that's on screen gives its place |
| Expo Go on the iPhone asked us to sign in | The Mac and the iPhone need the same Expo account. Our [iPhone guide](../guides/RUN_ON_IPHONE.md) covers both |
| A workout logged on the phone didn't show on the website until the person signed in again | Each device sends its changes, then downloads what the others changed: on opening, on coming back, and every minute |
| Changing a setting on one device could erase an exercise the person made on another, because the profile is sent whole (found by reading the code) | The two lists are joined before sending |
| Tapping a muscle, a calendar day or a number on Progress did nothing, and past workouts were at the very bottom. | A muscle opens its own page, a day or week opens its workouts, and the last 3 workouts are near the top with a list of all of them. |
| On a Monday, the weekly chart started with "0 kg". | It starts on last week until this week has a workout. |
| A workout's sets per muscle also counted sets that weren't ticked. | Only ticked sets count, like everywhere else. |
| A second browser tab showed "Couldn't open Inko's data", because SQLite in a browser gives its file to one tab | The website uses IndexedDB now. A set added in one tab shows in the other, and a workout finished with two tabs open was uploaded once |
| Changing the storage could lose what's only in the browser, such as a workout in progress | The data is copied, read back and compared before it's used, and the old file stays as a spare. In a real browser 2 workouts, one in progress, an injury and the profile all came over |
| A tab that waited while another tab changed account would have sent the last person's changes with the next person's login (found by a test) | It stops and loads again. The database also refuses anything the last person's tab still tries to save |
| Tests with two "tabs" passed although both shared the same code, because `vi.resetModules()` keeps mocked files | The files are mocked again for each tab, and a test checks that they're separate |
| 14 database tests failed while the website was being built at the same time | The computer was busy. Alone, all 553 passed |
| Jumping from a chapter of the About page straight to the top left its phone on the wrong screen | The page counts the chapters passed from their positions, not from which ones came into view |
| At 1024 px the About page's barbell went under the phone | Its width is worked out from the phone's real size |
| On a phone, scrolling the About page back up quickly showed two barbells at once, and rep marks over the heading | The scrolling part shared its place with the opening and only faded away. In a narrow window it now has its own part of the page, below the opening |
| A phone drawn inside the visitor's own phone looked odd | Narrow windows show the set itself instead, large, filling in with the scroll. A barbell moving alone there looked odd too |
| On a laptop, a barbell lifted itself beside "You lift" on the About page | The person drawn in lines does the set again, there and at the end of the page. Seen in a browser at 1440 px |
| That person's body crumpled while getting up from the bench, and the last press ended after the scene had scrolled away | The hips, tilt, hands and feet move and the joints follow from them, so limbs keep their length. The press is done earlier |
| Me looked good as a whole, but a person testing it couldn't concentrate on one topic with every card in view | Sections with a title, two cards per row, and a menu that stays at the top |
| Tapping the last section in that menu underlined another one, because the page ends before that section reaches the top. A time limit fixed it only when the computer was fast | The tapped name stays underlined while the page moves towards it, and lets go when it moves away |

### Login and protecting our Sarvam credits

| Problem | Fix |
|---|---|
| Anyone who found the voice server could spend our credits | It now needs a signed login token, and has daily limits for each person and for everyone |
| Two requests at the same moment could both take the last use of the day | One counter on Cloudflare counts them all. In a test with a limit of 3, five requests sent together gave exactly 3 through |
| Syncing and voice could each make a guest on a new phone | They share one sign-in |
| With no internet, an expired login looked like no login, so a new guest could replace the old one | The app now tells these apart, and never turns an account into a guest |
| A guest was made before the person could choose "Sign in" | Nothing is sent until the welcome screen is done |
| Safari doesn't support one of the headers our web database needs | We use `require-corp` instead of `credentialless`. It works in a Chromium browser. Not yet tested in Safari |
| Someone already signed in could open the welcome and sign-in pages by their address, and someone who wasn't could open pages such as a workout or an exercise | One list says who may open each page, and the app sends everyone else to Home or Welcome |

- **A counting number pushed its neighbours around.** On a laptop, "12,300 kg" broke onto two lines while it
  counted up. The finished number now holds its place, invisible, and the counting one is drawn over it.
- **Animations looked frozen in the test browser.** A browser pane in the background draws only about two
  pictures a second. We read the bars' heights from the page instead: they grew one by one and ended on
  the real values. This can't show how smooth they are.
- **29 app tests failed at once with timeouts.** Two type-checks, three test runs and a browser were running
  together. Nothing was broken: `npx vitest run --maxWorkers=4` alone passed.

- **A new link looked broken: an empty page.** The connection was slow and the first visit took about 25
  seconds to download. The live site was just as empty after 10. Opened again, it took 1.3 seconds. Before
  looking for a bug, compare with the live site and check how long the files took.

## Results

| Test | Result |
|---|---|
| Speech clips, clear or with moderate noise: were all numbers right? | 24 of 24 |
| Speech clips with very loud noise | 4 of 8 |
| 105B, everyday sentences | 38 of 40, with no wrong data saved |
| 105B, a new set straight after another | 19 of 19 |
| 105B, corrections we never tuned for | 6 of 8, with 1 that would save wrong data |
| 105B and Prism together, all 79 sentences | 76 right, 3 asked again, none that would save wrong data. See [PRISM.md](PRISM.md) |
| 105B and Prism, sets with no exercise name while one is open (27 Dec 2026) | 38 of 39, none that would save wrong data |
| 105B and Prism, the older sentences after that change (27 Dec 2026) | 83 of 88, 5 asked again, none that would save wrong data |
| Rest and page commands: 10 in a row in the app, with typed words in place of audio (28 Dec 2026) | 10 of 10 |
| 105B and Prism, wrong exercise, changed numbers and "remove it" after a set (28 Dec 2026) | 46 of 46, twice |
| 105B and Prism, "3 sets of 10" and its like (28 Dec 2026) | 6 of 6, seven times |
| Automated tests | 464 for the server and 312 for the app, all passing |

The speech clips are computer-generated voices in Hindi, Tamil and English. The
105B sentences were typed text, sent to the real API.

## Not solved yet

- **Voice on a network that blocks `workers.dev`.** On our office network the app loads, but neither
  voice server can be reached, so every voice request fails. On mobile data, voice worked on the `ui-revamp` link (29 Dec 2026). Our own domain for
  the voice server would probably fix it.
- **Many requests at once.** Sarvam limits how fast one key can ask, and everyone using Inko shares
  ours. We saw "Rate limit exceeded" when we ran two sets of test sentences together. Inko tries
  once more, then may say it's busy or that it didn't understand. Nothing wrong is saved. Run the
  real Sarvam tests one at a time, or they fail for this reason.
- **Prism doubts "saadhe" in English letters.** In "saadhe barah kilo" (12.5), our code and
  105B get the number right, but Prism scores it below 0.15, so Inko asks again. "साढ़े सात"
  works, and so does "साढ़े 7".
- **"साठ" (60) heard as 7.** With one computer-made Hindi voice, "बेंच साठ किलो" came back as
  "Bench 7 kg", with and without hint words. "पैंसठ" (65) was right. Try it with real voices.
- **Time by voice.** "Treadmill 20 minutes" isn't saved. 105B doesn't have cardio in its
  list, so Inko answers as if it weren't about training. Enter the minutes by touch.
- **Number words in six languages.** We read digits in every Indian script, but not the words
  in Malayalam, Marathi, Bengali, Gujarati, Punjabi or Odia. Inko asks for the
  missing number, unless the set has a planned weight. Then it keeps that one, without a
  warning.
- **A longer exercise list makes 105B ask a little more often.** With 121 exercises instead
  of 50, "Deadlift 100 kilo, nahi, 120 kilo 5 reps" was asked again in 3 of 3 runs, and in
  0 of 2 before. Over the two hardest groups, 74 of 81 answers were right, against 53 of 54
  before. None would have saved wrong data. All 15 new exercise sentences were right.
- **Results change a little between runs.** Mid-sentence corrections got 8 of 8, then 6 of 8.
  A Telugu number sentence was right in one run and asked again in the next. Inko asks when
  it isn't sure, so nothing wrong was saved.
- **Login on Android.** Login works on our real Supabase project in a browser and on an
  iPhone with Expo Go (27 Dec 2026). We still need to test it on an Android phone.
- **The last tap before a reload.** A workout in progress is saved 0.3 seconds after a tap. A set
  added 0.02 seconds before a reload was lost, in the old website and in the new one.
- **The website's new storage in Safari and Firefox.** We tested it in a Chromium browser only.
- **Emails aren't confirmed yet.** "Confirm email" is off, because Supabase's own email
  service only writes to our team. Someone could sign up with an email that isn't theirs.
  The fix is our own email service, which "forgot password" needs too. Once the real owner
  uses Google, that password stops working (`..._google_accounts.sql`).
- **Corrections in the middle of a sentence.** "Bench 60 இல்ல 70 kilo, 5 reps" was
  sometimes saved as two sets. The same sentence can get different answers on
  different runs, even with temperature 0. Inko shows what it saved, with Undo.
- **Very loud gyms.** Half of our loudest clips were misheard, so the voice test
  page warns about noise. The app doesn't have this warning yet.
- **Rest and page commands with real voices.** We tested them with typed words only. Saaras may
  write a Hindi or Telugu word in a way our list doesn't have. Then the sentence goes to 105B,
  and Inko says it didn't understand.
- **The demo with real voices and on a phone.** The guide's three English sentences worked in the
  browser with the Mac's computer-made Indian voice, through the real voice service (one run each).
  The Hindi and Telugu ones were only typed. We haven't opened the demo in the installed app.
- **Database tests on a busy computer.** Up to 20 of them failed with "Hook timed out in 10000ms"
  while the website was building and other checks ran. Nothing was broken: starting their test
  database just took too long. Close the dev servers and run `npm test` alone.
- **Asking outside a workout, with real voices.** One English and one Hindi question, spoken by the
  Mac's computer-made voices, were answered correctly in the browser. We haven't tried real voices
  or the installed app.
- **Talking while Inko talks.** The mic is off while Inko speaks, so "again" said over a reply is lost.
- **The new look and moving charts on a real phone.** We tested them in a browser, also with the installed
  app's layout. The installed app notices scrolling in another way (`components/useDrawIn.ts`), and we
  haven't seen that run or judged how smooth it is.
- **The new About page on real phones.** The scroll story was tested in a browser at 390, 1024 and 1366 px,
  forwards, backwards and with chapters left out. We haven't seen it on a real phone, where the demo runs in
  a frame inside the page, so check that scrolling stays smooth on a cheaper one. One problem we fixed: going
  back from Progress to the finished workout kept Progress's tip, because the guide looked at the page before
  it had changed. A tip now waits until its page is open (`test/demoPlay.test.ts`).
- **Me's sections in the installed app.** We saw them only on the website, and without the Account section,
  because the demo hides it.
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
