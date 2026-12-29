# How we put Inko online

What we set up on Supabase and Cloudflare on 27 Dec 2026, and why. To set up your own
copy, follow [LAUNCH.md](../../LAUNCH.md) instead.

## What is online

| Part | Where | Address |
|---|---|---|
| Web app | Cloudflare Pages, project `inko-gym` | https://inko-gym.pages.dev |
| Voice server | Cloudflare Workers, `inko-api` | https://inko-api.inko-gym.workers.dev |
| Accounts and workout copies | Supabase, project `inko` (Singapore) | Used by the app |

People only need the web app's link.

There is also a **test site**, for trying a branch before it goes live:
https://staging.inko-gym.pages.dev, with the voice server `inko-api-staging`. See
[Trying a branch before it goes live](#trying-a-branch-before-it-goes-live). One branch can also have
[its own link](#a-link-for-one-branch).

```mermaid
flowchart LR
  P[Phone or browser] -->|opens the link| W[Web app<br/>Cloudflare Pages]
  P -->|login, workouts| S[(Supabase)]
  P -->|voice + login token| V[Voice server<br/>Cloudflare Workers]
  V -->|public keys, to check the token| S
  V -->|secret key| A[Sarvam]
```

The web app is only files: it runs in the person's browser. The voice server's code runs on
Cloudflare, so the Sarvam key never reaches the app.

## 1. Supabase

1. Created the project with the **Data API** on and **API access to new tables** on. Our SQL
   doesn't grant that access itself, so without it workouts couldn't sync.
2. Under **Authentication → Sign In / Providers**, turned on **email** and **anonymous
   sign-ins** (guests), and turned off **Confirm email**, because we have no email service yet.
3. Checked that the current **JWT key** is ECC (P-256), also called ES256. The voice server
   refuses the older shared-secret type.
4. Ran [the SQL file](../../supabase/migrations/20261226000000_core_app.sql) once in the
   **SQL Editor**. It made 6 tables, the rules that keep each person to their own rows, and
   two save functions.
5. Put the project URL and **publishable** key in `apps/mobile/.env`.

## 2. Voice server on Cloudflare

1. Chose the account's public name, `inko-gym`, under **Workers & Pages → Subdomain**.
2. Logged in with `npx wrangler login`.
3. Set `SUPABASE_URL` in [wrangler.jsonc](../../apps/api/wrangler.jsonc), so the server knows
   whose logins to trust.
4. Uploaded it with `npm run deploy:api`.
5. Added the Sarvam key as a secret. Cloudflare doesn't show it again:

   ```bash
   npx wrangler secret put SARVAM_API_KEY --config apps/api/wrangler.jsonc --env ""
   ```

6. Put the server's address in `apps/mobile/.env` as `EXPO_PUBLIC_API_URL`.

## 3. Web app on Cloudflare

1. Created the Pages project, once, with `main` as its production branch.
2. Built and uploaded the app. `npm run deploy:web` now does both. The values in
   `apps/mobile/.env` are built in at this step.
3. Set `APP_ORIGIN` in `wrangler.jsonc` to the web app's link and deployed the voice server
   again. Browsers block voice from any other website.

## Updating it

| You changed | Run |
|---|---|
| The voice server | `npm run deploy:api` |
| The app | `npm run deploy:web` |
| `packages/shared` | Both, voice server first |

**Before putting the `voice-limits-ui-test` work online**, run its three new SQL files in the
Supabase **SQL Editor**, in this order: `20261227000000_set_goals.sql`,
`20261227010000_custom_exercises.sql`, `20261227020000_spaces.sql`. Without them the new app can't
save profiles, so nothing after that syncs. They add to the tables and don't delete anyone's data.

**Before merging `google-sign-in`**, run `20261227040000_delete_account.sql`. Without it, nobody can
delete their account.

**Before turning Google on in Supabase**, run `20261227030000_google_accounts.sql`, then follow
[Turn on Google sign-in](TURN_ON_GOOGLE.md). Turning Google off hides the button again.

Both upload the code **on your computer** to the live site, whichever branch you're on.
Once automatic deployment is set up, use them only if GitHub Actions is down.

## Automatic deployment

[deploy.yml](../../.github/workflows/deploy.yml) runs on GitHub Actions. A pull request gets
the type checks and tests. When `main` changes, it runs them again, then deploys the voice
server and the web app, and checks that both answer. `staging` does the same for the test site. If a test fails, nothing is deployed.

It needs these once, in GitHub under **Settings → Secrets and variables → Actions**:

| Name | Tab | Value |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | Secrets | A token that can edit **Workers** and **Pages** in our account only |
| `CLOUDFLARE_ACCOUNT_ID` | Secrets | From **Workers & Pages** in Cloudflare |
| `EXPO_PUBLIC_SUPABASE_URL` | Variables | The same three values as in `apps/mobile/.env` |
| `EXPO_PUBLIC_SUPABASE_KEY` | Variables | The **publishable** key, never the secret one |
| `EXPO_PUBLIC_API_URL` | Variables | The voice server's address |

The Sarvam key isn't needed: it stays on Cloudflare. **Database changes aren't automatic.**
Run a new file from `supabase/migrations` in Supabase before merging the code that needs it.

## Trying a branch before it goes live

```mermaid
flowchart LR
  F[Your branch] -->|merge| S[staging] -->|automatic| T[Test site]
  T -->|friends say it works| P[Pull request from your branch] -->|merge| M[main] -->|automatic| L[Live site]
```

1. Merge your branch into `staging` and push. In about two and a half minutes it's on
   https://staging.inko-gym.pages.dev:

   ```bash
   git switch staging && git pull && git merge your-branch && git push
   ```

2. Share the link. Anyone who has it can open it.
3. When it works, open a pull request from **your branch** to `main`, not from `staging`.
   `staging` can hold other people's unfinished work.

| | Live site | Test site |
|---|---|---|
| Sarvam credits a day, for everyone | 300 | 50 |
| Voice commands a day, for everyone | 1,500 | 200 |
| Plan files a day, for everyone | 50 | 5 |
| Photos a day, for everyone | 200 | 30 |
| Sarvam credits, Supabase accounts and workouts | Shared | Shared |

- **Test workouts are saved in the real database.** Don't try a risky database change there.
- The test site's voice server needs its own copy of the Sarvam key, once:

  ```bash
  npx wrangler secret put SARVAM_API_KEY --config apps/api/wrangler.jsonc --env staging
  ```

- **A new limit in `wrangler.jsonc` goes in twice:** at the top for the live site, and under
  `env.staging` for the test site. If one is missing, that server refuses everyone.
- The live command names the live server too: add `--env ""` when you change its key.

## A link for one branch

To show a design without changing the test site for everyone, put the branch on its own link.
`ui-revamp` is on https://ui-revamp.inko-gym.pages.dev.

From the main folder, on that branch:

```bash
EXPO_PUBLIC_API_URL=https://inko-api-staging.inko-gym.workers.dev npm run export:web -w @inko/mobile -- --clear
```

```bash
npx wrangler pages deploy apps/mobile/dist --project-name inko-gym --branch ui-revamp
```

- **`--branch` decides the link.** `main` there would replace the live site.
- `apps/mobile/.env` needs the Supabase address and publishable key, or the link has no login.
- **Voice uses the test site's server,** and shares its daily limits. That server answers only the
  addresses in `APP_ORIGIN` under `env.staging` in `wrangler.jsonc`. Add a new link there, after a
  comma, and run `npm run deploy:api:staging`. For a link without voice, leave `EXPO_PUBLIC_API_URL` empty.
- **A push to `staging` deploys that server again** with the list in the `staging` branch. If the link
  isn't in it, voice stops there until the branch is merged into `staging`.
- **Accounts and workouts are the real ones,** as on the test site.
- It doesn't update by itself. Run both commands again after a change.
- Anyone with the link can open it. Cloudflare asks search engines not to list it.

## Problems we found and fixed

| Problem | Fix |
|---|---|
| Voice failed on the office network, on the live site too. It blocks every `workers.dev` address | Use another network, such as mobile data. For good: give the voice server our own domain |
| The first voice server upload failed: the name `inko` was taken | Chose `inko-gym` in the dashboard |
| The new server didn't answer at first | Waited about two minutes for Cloudflare to make its security certificate |
| `wrangler pages project create` made a Worker instead of a Pages project | Deleted it and added `--force`, needed only when creating the project |

## What we tested

- All 269 automatic tests passed before the web app went online.
- The voice server refuses requests with no login or a fake one (401).
- The web app's 48 live files match the build, the welcome screen opens, and the Sarvam key
  isn't in the files.
- Voice worked from the app on our computer, through the online voice server.
- The first automatic deployment, on 27 Dec 2026, passed the tests and updated both parts in
  about two and a half minutes.

## Known limits

- **The first visit is slow on a slow connection.** It took about 25 seconds on ours, with an empty page
  at first, then 1.3 seconds the next time. About 4 MB of it is fonts, and all of them load at the start.
  If the icon font takes over 12 seconds, icons are missing until the page is opened again.

- **Not tested yet:** guest login, saving and voice on the live link, and Safari on iPhone.
- Changes to the database tables are run by hand in Supabase.
