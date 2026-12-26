# Languages in Inko

The app can be read in English and ten Indian languages: Hindi, Marathi, Bengali, Gujarati, Punjabi, Tamil, Telugu, Kannada, Malayalam and Odia. People choose one on the first screen, or later under Goals.

**All ten are in Beta.** The words were drafted by AI, and no fluent speaker has checked them yet. The app says so to anyone who picks one.

Exercise names such as "Bench press" stay in English, because that is what people say at the gym.

## How to approve a language

You need to speak it well. It takes about 20 minutes.

1. **Use the app in your language** on a real phone. Add a set, change it, undo it, look at the calendar, set a goal and delete your data.
2. **Fix the wording** in `packages/shared/src/i18n/<code>.ts`. It should sound like a friendly gym buddy, not a government form. Keep anything in `{curly brackets}` exactly as it is.
3. **Check the number words** under your language in `apps/api/src/actions/numbers.ts`. Add common ones that are missing. Leave out a word that also means something else.
4. **Look for cut-off letters**, especially above and below the line.
5. Put your GitHub name in `approvedBy` for your language in `packages/shared/src/i18n/index.ts`. The Beta label then goes away.
6. Run `npm run check`.

| Language | Code | Screen text approved by | Voice tested by |
|---|---|---|---|
| Hindi | `hi` | – | – |
| Marathi | `mr` | – | – |
| Bengali | `bn` | – | – |
| Gujarati | `gu` | – | – |
| Punjabi | `pa` | – | – |
| Tamil | `ta` | – | – |
| Telugu | `te` | – | – |
| Kannada | `kn` | – | – |
| Malayalam | `ml` | – | – |
| Odia | `or` | – | – |

**Voice is approved separately**, once it is in the app. Record about 20 sentences per language: adding, fixing, deleting and goals, including mixed ones such as "Bench aravai kilo, 8 reps". Not one wrong number may be saved. Only claim a language in the submission after this.

## What `npm run check` catches

- A missing or empty sentence
- A lost `{placeholder}`
- Letters from another script, such as Telugu in the Kannada file
- A language that needs more plural forms than "one" and "other"
- Digits typed in an Indian script that Inko can't read
- A number word with two different values
- Most text typed straight into a screen, where it can't be translated

It can't tell whether a sentence sounds natural. Only a speaker can.
