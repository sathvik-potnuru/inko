# How we organise our docs

## Where things go

| Folder | What goes in it | Examples |
|---|---|---|
| `docs/plan/` | What we plan to build, and when | [INKO_PLAN.md](plan/INKO_PLAN.md), [INKO_BUILD_PLAN.md](plan/INKO_BUILD_PLAN.md), [LOGIN_AND_DEPLOY.md](plan/LOGIN_AND_DEPLOY.md), [CONFIRM_EMAIL.md](plan/CONFIRM_EMAIL.md), [DEMO_MODE.md](plan/DEMO_MODE.md) |
| `docs/guides/` | Step-by-step guides, and how we set things up | [RUN_ON_IPHONE.md](guides/RUN_ON_IPHONE.md), [HOW_WE_DEPLOYED.md](guides/HOW_WE_DEPLOYED.md), [TURN_ON_GOOGLE.md](guides/TURN_ON_GOOGLE.md) |
| `docs/design/` | Screens and app flow. Pictures go in `design/images/` | [DESIGN.md](design/DESIGN.md) |
| `docs/sarvam/` | How we use each Sarvam product, one file each | [FLOW.md](sarvam/FLOW.md), [SAARAS.md](sarvam/SAARAS.md), [SARVAM_105B.md](sarvam/SARVAM_105B.md), [PRISM.md](sarvam/PRISM.md), [HANDS_FREE.md](sarvam/HANDS_FREE.md) |
| `benchmarks/` | Tests we can repeat, with their results. This one is in the main folder because it has code | [Speech](../benchmarks/speech/README.md) |

Only the project's front-page `README.md` stays in the main folder. If nothing
fits, add a folder named after the topic and list it here.

## Rules

1. **One topic per file.** Name it in capitals with underscores, such as
   `BULBUL.md`.
2. **Update the doc in the same pull request as the code,** so they always match.
3. **Say what is built and what is planned.** Judges read these files.
4. **Write only results we measured,** and say how we tested.
5. **Never include keys, passwords or personal details.** This repo is public.
6. **Link new files** from the table above and from the main `README.md`.
7. **Write flowcharts as Mermaid text,** so anyone can edit them. See
   [FLOW.md](sarvam/FLOW.md).

## Template for a feature or Sarvam product

```md
# How Inko uses <name>

One or two sentences: what it does and why we need it.

## How it works
## Settings we chose, and why
## Problems we found and fixed
## What we tested
## Known limits
## Code
```
