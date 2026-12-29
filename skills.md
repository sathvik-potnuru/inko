---
name: inko-ui
description: Inko's design rules. Read before adding or changing any screen in apps/mobile.
---

# Inko UI

Page layouts for the phone app and the web are in
[inko-layouts](.claude/skills/inko-layouts/SKILL.md).

For people in the middle of a set: one hand, sweaty, glancing for two seconds.
Calm, dark, big numbers. If something isn't needed for the next set, it's one tap away, not on screen.

## Colour

All colours come from `src/theme.ts`. No hex codes in screens.

The table is Inko's own theme, the default. People can choose others (`src/lib/themes.ts`),
so name a colour by its job and never count on it being ivory or black:

- Words on the accent use `onAccent`, and words on green use `onSuccess`. On any other colour, use `inkOn(colour)`.
- A new colour in `Colors` needs a value for both of Inko's themes and a rule in `buildTheme`.
- Look at a new screen in Inko dark, Gruvbox dark and Nord light.
- People can also change the font and its size. Give text room to grow by 20%, and check a new
  screen on a phone with Poppins, Bold and Largest: that's the widest it gets.

| Role | Dark | Light | Use |
|---|---|---|---|
| Background | black | white | Every screen |
| Main | ivory `#F2E2C0` | bronze `#6B5524` | The one main action, the current set, chart lines |
| Done / better | mint `#A8F0D0` | green `#1E6B4B` | Ticked sets, goals reached, going up, the rest bar. Nothing else |
| Careful | amber | brown | Injuries, below the goal |
| Muscle colours | | | Only in charts and thin bars |

In Inko's own theme, black and ivory lead. Green is a small signal: if a screen looks green, it's wrong.

**Icons** are Phosphor, through `components/icons.tsx`: one line style, filled only for what is chosen or done. A new icon gets a line there.
Colour never carries meaning alone: add a tick, a sign or a word.

**Paint** (`enamel` and `platePaint` in `theme.ts`) is for gym things only: routine cards, plates, and training days in the calendar.
It's the same in every theme. Never paint a button, a page or a heading.

## Lettering

- Page titles, routine names and big numbers use `...plate`: tall, narrow letters, like the ones on a weight plate.
  Section headings use `font.section`. Everything else stays in the reading font.
- Always give it a `fontSize` and a `lineHeight`. Never use it below 18, for sentences people must read
  carefully, or in all capitals.
- Another chosen font or an Indian script replaces it by itself. Check that the words still fit.

## Layout

- **One bold thing per screen.** Home: what to train next. Workout: the numbers. Progress: the chart.
- **Few cards.** Lists are plain rows with a hairline between them. Never a card in a card. Routines are the exception: painted cards.
- Corners: 5 for small, 8 for buttons, chips and inputs, 10 for cards. Only round things (avatars, days, play) are round.
- On the website, sections are ruled: a line on top and no box around them.
- One mark from the gym: a hand-drawn chalk line under a page's greeting (`components/Chalk.tsx`). One per page at most.
- Row gap < group gap < section gap (8, 16, 28).
- At most one badge in a row.
- Text is 12 or larger. Numbers use `tabular-nums`, so they don't jump.

## Touch

- Targets are at least 44 × 44, with 8 between them. Use `hitSlop` for small text.
- Every swipe also has something to tap.
- The bottom right is for voice. It stays small and never covers the numbers.
- Extra controls (set type, goal, remove, notes) open where they're needed.

## Motion

- Movement that answers a tap explains a change, takes under 200 ms, and is skipped when the phone asks for less motion.
- Tabs and lists just appear.
- **Charts draw themselves once, when they're scrolled into view**, in about a second. Use `useDrawIn`,
  `GlideBar` for a single bar, and `CountUp` for a page's own big number. Not in lists or feeds, and never for a number someone is typing.
- They end on the real values, keep their full size from the start so nothing around them moves, and are
  complete at once with less motion.
- A page that's loading shows `Loader`. A button that's working keeps its small spinner.
- The longest animation is Inko's opening on Home (`InkoIntro.tsx`): 2.3 seconds, once per app start, and nothing waits for it.

## Ours, not Hevy's

No table with Set / Previous / kg / Reps headings, and no Duration / Volume / Sets strip.
Units sit next to the numbers, one exercise fills the screen, and last time and the goal show only on the current set.

## Before you finish

- [ ] Dark and light, at 360 and 440 wide
- [ ] Long names, no history, keypad open, rest running, a voice message showing
- [ ] Nothing hidden behind the bottom bar
- [ ] Icon-only buttons have an `accessibilityLabel`
- [ ] `npm run check` passes

Ideas came from the team's two mock-ups, [mobile-taste](https://github.com/draftbit/mobile-taste-skill),
[Expo skills](https://github.com/expo/skills), [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill),
[HeroUI Native](https://heroui.com/en/docs/native/components), and workout apps on Dribbble and Pinterest.
