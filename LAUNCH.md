# Launching Inko on your own accounts

How to run Inko yourself and put it online with **your own** Supabase,
Cloudflare and Expo accounts. Each teammate can do this separately; nobody
needs anyone else's passwords or keys.

| Step | What you get | Account needed | Required? |
|---|---|---|---|
| [1. Run it on your computer](#1-run-it-on-your-computer) | The app in your browser and on your phone | None | Yes |
| [2. Supabase](#2-supabase-cloud-copy-of-the-data) | A cloud copy of every workout | Supabase (free) | Optional |
| [3. Web link on Cloudflare](#3-web-link-on-cloudflare-pages) | A link anyone can open | Cloudflare (free) | Optional |
| [4. Android APK](#4-android-apk-with-expo-eas) | An app file to install on Android | Expo (free) | Optional |
| [5. Voice server](#5-voice-server-on-cloudflare-workers) | Voice online. **Do this before steps 3 and 4**, because the app has its address built in | Cloudflare + Supabase + Sarvam key | Optional |

**Our team's copy is already online:** the web app is at https://inko-gym.pages.dev and the
voice server at https://inko-api.inko-gym.workers.dev. Updating them needs a login to the
Cloudflare account that owns them.

Without steps 2–5 the app still works fully: everything is saved on
the device.

**Never commit or paste in chat:** `.env` files, the Supabase **secret /
service_role** key or database password, the Sarvam API key, or Cloudflare and
Expo tokens. `.env` files are already in `.gitignore`.

---

## 1. Run it on your computer

Needs **Node.js 22.19 or newer** and git.

```bash
git clone https://github.com/sathvik-potnuru/inko.git
cd inko
npm install
npm run dev:web
```

Open http://localhost:8081. On a laptop the app shows as a phone-width column.

Before pushing changes, run `npm run check` (type checks and tests).

### Test on your phone with Expo Go

Expo Go runs the app straight from your computer, so you don't need to build an
APK. Two servers must be running: one sends the app to the phone, the other
handles voice.

**Using an iPhone?** Follow [Run Inko on your iPhone](docs/guides/RUN_ON_IPHONE.md)
instead. It also covers the Expo sign-in and the Mac firewall.

**Once**

1. Install **Expo Go** on the phone, from the Play Store or App Store.
2. In the repo, run `npm install`.
3. Copy `apps/api/.env.example` to `apps/api/.env` and add your Sarvam key.

**Each time**

1. Connect the phone and the computer to the **same Wi-Fi**. A phone's hotspot
   works too. Don't use a gym's or café's Wi-Fi: anyone on it could use your
   voice server and spend your credits.
2. In one terminal, start the voice server:

   ```bash
   npm run dev:api:phone
   ```

   Use this one, not `npm run dev:api`, which only this computer can reach. If
   Windows asks about the firewall, choose **Allow** and tick **Public networks**.
3. In a second terminal, start the app:

   ```bash
   npm run dev:mobile
   ```

   It shows a QR code, with an address such as `exp://192.168.1.20:8081` below it.
   The numbers are your computer's address on the Wi-Fi.
4. Check voice first. In the phone's browser, open that same address on port 8790,
   such as `http://192.168.1.20:8790/health`. It should show `{"ok":true}`.
5. Open the app. On Android, scan the QR code inside Expo Go. On iPhone, scan it
   with the Camera app.
6. Try it with the phone's volume up:

   | Do this | You should get |
   |---|---|
   | Tap the mic, say "Bench 60 kilo, 8 reps", tap again | The set is ticked, and Inko says it back |
   | Say "Squat 80 kilo" | Inko asks how many reps |
   | Say "8 reps" | The squat is ticked |
   | Tap the mic while Inko is talking | Inko goes quiet at once |
   | Tap Undo | The last change is reversed, silently |

Press **Ctrl+C** in both terminals when you're done. Changes to the code show up on
the phone by themselves. If they don't, press `r` in the app's terminal.

## 2. Supabase: cloud copy of the data

1. Create a project at [supabase.com](https://supabase.com).
2. **Authentication → Sign In / Providers**:
   - Turn on **Allow anonymous sign-ins**, for guests.
   - Turn on **Email**, set the shortest password to 8 characters, and turn
     **Confirm email** off. Supabase's own email service only writes to your team, so
     with it on, nobody else could create an account.
   - In **JWT signing keys**, check that the current key is **ES256** or **RS256**. If it's the
     older shared secret, migrate and rotate it, or the voice server refuses everyone.
3. **SQL Editor**: paste and run
   `supabase/migrations/20261226000000_core_app.sql`, then
   `supabase/migrations/20261227000000_set_goals.sql` (goals), then
   `supabase/migrations/20261227010000_custom_exercises.sql` (people's own exercises), then
   `supabase/migrations/20261227020000_spaces.sql` (spaces for friends and family), then
   `supabase/migrations/20261227030000_google_accounts.sql` (protects accounts that Google is
   added to), then `supabase/migrations/20261227040000_delete_account.sql` (lets people delete
   their account), then
   `supabase/migrations/20261228000000_posts.sql` (photos and words in spaces), then
   `supabase/migrations/20261228010000_space_board.sql` (who kept to their goal this week), then
   `supabase/migrations/20261228020000_day_logs.sql` (body and food). It creates the tables,
   row-level security (each person only sees their own rows) and the save
   functions.
   **"Forgot password?"** needs an email service. Under **Authentication → Emails →
   SMTP Settings**, connect one. Under **Authentication → URL Configuration → Redirect URLs**,
   add `https://inko-gym.pages.dev/reset`. Then set `EXPO_PUBLIC_EMAIL_READY` to `1` as a GitHub
   Actions variable (and in `apps/mobile/.env`), and deploy.
4. In **Project Settings**, copy the **Project URL** and the
   **publishable (anon)** key (the **Connect** button at the top of the
   project also shows both).
5. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and fill both in:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_KEY=<publishable key>
   ```

6. Restart `npm run dev:web`. **Me → Your data** should say everything is
   saved to Supabase. New workouts appear in Supabase under **Table Editor →
   workouts**.

The publishable key is meant to be inside the app; row-level security is what
protects the data. The **secret / service_role** key must never go in the app.

### Sign in with Google (optional)

The website shows "Continue with Google" by itself once Google is on in Supabase, and
hides it again when it's off. So does the installed app. For our own live site,
follow [Turn on Google sign-in](docs/guides/TURN_ON_GOOGLE.md) instead.

1. Check that you ran `20261227030000_google_accounts.sql` in step 3 above. **Without it,
   someone who made an account with your email could still open it after you use Google.**
2. In the [Google Cloud Console](https://console.cloud.google.com/auth/overview), create a
   project and set up the consent screen with the audience **External**. It's free.
3. Under **Clients**, create a **Web application**:
   - JavaScript origins: `http://localhost:8081` and your web link
   - Redirect URI: the **Callback URL** on Supabase's Google page,
     `https://xxxx.supabase.co/auth/v1/callback`
4. In Supabase, under **Authentication → URL Configuration**, set the **Site URL** to your web
   link. Add your web link and `http://localhost:8081` to the **Redirect URLs**, each ending in `/**`,
   and `inko://google` for the installed app.
5. Under **Authentication → Sign In / Providers**, turn on **Allow manual linking**. Guests need
   it to keep their workouts.
6. Last, open **Google** there, paste the client ID and secret, and turn it on. The secret goes
   only into Supabase, never into the app or the repo.

## 3. Web link on Cloudflare Pages

1. Create a free account at [cloudflare.com](https://cloudflare.com).
2. Log in from the terminal (opens your browser):

   ```bash
   npx wrangler login
   ```

3. Deploy from the repo root:

   ```bash
   npm run deploy:web
   ```

   This builds the web app into `apps/mobile/dist` and uploads it to a
   Cloudflare Pages project called `inko-gym`. The first time, wrangler asks to
   create the project; enter `main` as the production branch.

   It prints a link for this one upload, like `https://a1b2c3d4.inko-gym.pages.dev`. Share
   the main link without the first part instead. Voice works only on the main link. Page
   names are shared by everyone on Cloudflare, so in your own account the main link may
   have a few extra letters: copy it from the Cloudflare dashboard.

Notes:

- The values in `apps/mobile/.env` are built into the web app at this step. Without
  `EXPO_PUBLIC_API_URL` (step 5) there is no mic button. Without the Supabase keys, the
  online app saves data only in each visitor's browser.
- `apps/mobile/public/_headers` is uploaded with the build. Cloudflare needs it
  to read data the website saved in SQLite before 28 Dec 2026; don't delete it yet.
- Run `npm run deploy:web` again after each change to update the link. It uploads the code
  on your computer **straight to the live link**, whichever Git branch you're on.

## 4. Android APK with Expo EAS

Inko is linked to the Expo project `inko` in the account `sathvik-potnurus-team` (`owner` and
`projectId` in `apps/mobile/app.json`). The live Supabase and voice server addresses are saved there.
**Don't delete that project:** it keeps the key that signs the app, and a phone only accepts an update
signed with the same key.

1. Ask for an invite to that account (expo.dev → Members). Then log in, from `apps/mobile`:

   ```bash
   npx eas-cli@latest login
   ```

2. Build the APK, from the repo root or `apps/mobile`:

   ```bash
   npm run build:apk
   ```

   It runs on Expo's servers and takes about 20 minutes. The free plan has 15 Android builds a month.
   Open the link it prints on an Android phone to install it. Android asks to allow installing from
   your browser the first time.

**Try your change in Expo Go on an Android phone before you build.** It takes a minute, and it shows
problems that a browser and the tests can't. Two of them kept the first APK from working: text with a
size of 0 closes the app, and a card with a fixed height limits how tall its contents can measure.

**With your own Expo account:** remove `owner` and `extra.eas` from `app.json`, run
`npx eas-cli@latest init`, and don't commit that change. The `.env` file isn't uploaded, so set the
values too. Without the last one there is no mic button:

```bash
npx eas-cli@latest env:set preview --name EXPO_PUBLIC_SUPABASE_URL --value https://xxxx.supabase.co --visibility plaintext
npx eas-cli@latest env:set preview --name EXPO_PUBLIC_SUPABASE_KEY --value <publishable key> --visibility plaintext
npx eas-cli@latest env:set preview --name EXPO_PUBLIC_API_URL --value https://inko-api.xxxx.workers.dev --visibility plaintext
```

The `production` profile in `eas.json` makes an `.aab` for the Play Store; we
don't need it for the hackathon.

### Release the APK from GitHub

**Actions → Release the Android app → Run workflow**, keep the branch `main`, and type a tag. It
tests the code, builds the APK on Expo, checks it for secret keys and publishes a release with
`inko.apk`. It takes about 30 minutes, and longer when Expo is busy. Nothing starts it by itself.

| Tag | What happens |
|---|---|
| New, such as `v0.11.0` | The tag is made on `main` as it is now |
| One that exists and is part of `main` | The app is built as it was at that tag |
| With a dash, such as `v0.11.0-beta.2` | The release is marked as a pre-release |

The newest normal release always downloads from
`https://github.com/sathvik-potnuru/inko/releases/latest/download/inko.apk`.

**Setup, once:** in expo.dev, make an access token for an account that can build the project
(Account settings → Access tokens). Save it in GitHub as the secret `EXPO_TOKEN`, under Settings →
Secrets and variables → Actions. Never put it in the repo or a chat. The button appears once
`.github/workflows/release-apk.yml` is on `main`.

### Test builds, without Expo's limit

Each time `main` changes, GitHub builds **Inko Test** (`.github/workflows/test-apk.yml`). It uses
GitHub's computer instead of Expo's, so it doesn't use the 15 free builds, and it needs no Expo login.

1. Open **Actions → Android test build** and choose the newest run.
2. Under **Artifacts**, download `inko-test-apk` (you need to be signed in to GitHub, and it's kept for 7 days).
3. Unzip it and open `inko-test.apk` on an Android phone.

To try another branch, use **Run workflow** there and choose the branch.

| | Inko Test | Inko |
|---|---|---|
| Made by | `test-apk.yml`, by itself | `release-apk.yml`, when someone starts it |
| Built on | GitHub, no monthly limit | Expo, 15 a month |
| Package | `app.inko.gym.test` | `app.inko.gym` |
| Signed with | The public test key from Expo's template | The team's own key, kept by Expo |
| For | The team | Everyone |

They're two separate apps, so both can be on one phone and a test build never touches the workouts
in the real one. **Inko Test still uses the live Supabase and voice server**, so sign in with a test
account. Never share it as the real app: anyone can sign with its key.

**Google sign-in** in Inko Test needs `inko-test://google` in Supabase's Redirect URLs. Without it,
Google ends on the website. It runs only on 64-bit ARM phones, which nearly all recent ones are.

`apps/mobile/app.config.js` makes the difference between the two: `INKO_VARIANT=test` builds Inko
Test, and without it the app is exactly what `app.json` says.

## 5. Voice server on Cloudflare Workers

The server refuses anyone without an Inko login and limits voice use each day, so a
stranger can't spend your Sarvam credits.

**On your computer**

```bash
cp apps/api/.env.example apps/api/.env   # then add your SARVAM_API_KEY
npm run dev:api                          # http://localhost:8790, skips the login check
```

`npm run dev:api:login` checks logins like the online server.

**Online.** Do step 2 first, then:

1. In `apps/api/wrangler.jsonc`, set `SUPABASE_URL` to your project URL. While it's
   empty, everyone is refused.
2. Log in and upload the server from the repo root. It prints its address:

   ```bash
   npx wrangler login
   npm run deploy:api
   ```

3. Add the Sarvam key. It asks for the key, so it never lands in a file:

   ```bash
   npx wrangler secret put SARVAM_API_KEY --config apps/api/wrangler.jsonc --env ""
   ```

4. **Check that it's protected.** This must show `login_required`. If it doesn't, stop:

   ```bash
   curl -X POST https://inko-api.xxxx.workers.dev/v1/speech
   ```

5. Put the address in `apps/mobile/.env` as `EXPO_PUBLIC_API_URL`, then do step 3.
6. In `wrangler.jsonc`, set `APP_ORIGIN` to your web link, without a slash at the end,
   and run `npm run deploy:api` again. Otherwise browsers block voice.

To change the daily limits, edit `USER_DAILY_LIMIT` and `TOTAL_DAILY_LIMIT` in
`wrangler.jsonc` and deploy again. `"0"` turns voice off. `USER_PLAN_LIMIT` and
`TOTAL_PLAN_LIMIT` do the same for workout plans read from a photo or PDF, and
`USER_PHOTO_LIMIT` and `TOTAL_PHOTO_LIMIT` for photos of a meal, a body report or a machine.

The Sarvam key is stored as a Cloudflare secret, never in the repo or the app.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Couldn't open Inko's data" on the web | If it says Inko was updated, close its other tabs and reload. Otherwise update the browser. Private windows may block the storage Inko needs. |
| The app doesn't load in Expo Go | Same Wi-Fi for both, or run `npx expo start --tunnel` in `apps/mobile`. A tunnel carries only the app, not voice. |
| The app opens but says "Can't reach Inko" | Start the voice server with `npm run dev:api:phone`, then open the `/health` address from step 4 on the phone. Then tap **Retry**: your clip is kept. |
| `/health` works on the computer but not on the phone | Windows is blocking it. In PowerShell as administrator, run `New-NetFirewallRule -DisplayName "Inko phone testing" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8790,8081 -RemoteAddress LocalSubnet`. To undo it later, run `Remove-NetFirewallRule -DisplayName "Inko phone testing"`. |
| It worked yesterday but not today | Your computer's address may have changed. Scan the new QR code. |
| Inko shows the reply but makes no sound | Check that **Me → Spoken replies** is on. Turn up the media volume, and check that no Bluetooth headset is connected. |
| Me says Supabase keys aren't set | Check `apps/mobile/.env` names match `.env.example`, then restart the dev server. |
| Supabase says anonymous sign-ins are disabled | Step 2.2. |
| Creating an account says to open a link in an email | Turn **Confirm email** off (step 2.2). |
| Voice says it couldn't check your login | `SUPABASE_URL` in `wrangler.jsonc` must be the same project as in the app, and its signing key must be ES256 or RS256 (step 2.2). |
| Voice works on the phone but not on the web link | `APP_ORIGIN` must match the link exactly (step 5.6). If it does, the network may block `workers.dev`: try mobile data. |
| Web link shows an old version | Run `npm run deploy:web` again; hard-refresh the page. |
| Want a fresh start | **Me → Delete my account.** It clears that browser or phone, and deletes your user and everything of yours in Supabase. |
| "Your account couldn't be deleted" although you're online | Run `20261227040000_delete_account.sql` (step 2.3). |
