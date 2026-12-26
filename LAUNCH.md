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
| [5. Voice server](#5-voice-server-on-cloudflare-workers) | Sarvam speech-to-text online | Cloudflare + Sarvam key | Not yet |

Without steps 2–5 the app still works fully: everything is saved in SQLite on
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
git checkout core-application
npm install
npm run dev:web
```

Open http://localhost:8081. On a laptop the app shows as a phone-width column.

**On your Android phone:** install **Expo Go** from the Play Store, run
`npm run dev:mobile`, and scan the QR code. The phone and computer must be on
the same Wi-Fi.

Before pushing changes, run `npm run check` (type checks and tests).

## 2. Supabase: cloud copy of the data

1. Create a project at [supabase.com](https://supabase.com).
2. **Authentication → Sign In / Providers**: turn on **Allow anonymous
   sign-ins**. Inko uses guest accounts until real sign-in is built.
3. **SQL Editor**: paste and run
   `supabase/migrations/20261226000000_core_app.sql`. It creates the tables,
   row-level security (each person only sees their own rows) and the save
   functions.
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
   Cloudflare Pages project called `inko-web`. The first time, wrangler asks to
   create the project; pick any production branch name (for example `main`).
   It prints your link, like `https://inko-web.pages.dev`. If that name is
   taken in your account, change `--project-name` in
   `apps/mobile/package.json`'s `deploy:web` script.

Notes:

- The Supabase keys in `apps/mobile/.env` are built into the web app at this
  step. Without them, the online app saves data only in each visitor's browser.
- `apps/mobile/public/_headers` is uploaded with the build. Cloudflare needs it
  so SQLite can run in the browser; don't delete it.
- Run `npm run deploy:web` again after each change to update the link.

## 4. Android APK with Expo EAS

1. Create a free account at [expo.dev](https://expo.dev).
2. Log in and link the project (run inside `apps/mobile`):

   ```bash
   cd apps/mobile
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

   `eas init` adds your Expo project id to `app.json`. **Don't commit that
   change** if each teammate uses their own Expo account, or the next person's
   build goes to your project. If the team shares one Expo account (invite
   teammates in expo.dev → Members), commit it once.

3. If you set up Supabase, give the cloud build the same two keys (the `.env`
   file isn't uploaded to Expo):

   ```bash
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value https://xxxx.supabase.co --environment preview --visibility plaintext
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_KEY --value <publishable key> --environment preview --visibility plaintext
   ```

4. Build the APK (from the repo root or `apps/mobile`):

   ```bash
   npm run build:apk
   ```

   This uses the `preview` profile in `apps/mobile/eas.json`, which makes an
   installable `.apk`. The build runs on Expo's servers and takes about 10–20
   minutes. When it's done, open the link it prints on an Android phone to
   download and install. Android asks to allow installing from your browser
   the first time.

The `production` profile in `eas.json` makes an `.aab` for the Play Store; we
don't need it for the hackathon.

## 5. Voice server on Cloudflare Workers

**Don't do this yet.** The server has no login or daily limit, so anyone with
the link could spend your Sarvam credits. It stays local until that's built
(see `docs/plan/INKO_BUILD_PLAN.md`).

To run it locally:

```bash
cp apps/api/.env.example apps/api/.env   # then add your SARVAM_API_KEY
npm run dev:api                          # http://localhost:8790
```

When limits exist, deploying will be:

```bash
npx wrangler login
npx wrangler secret put SARVAM_API_KEY --config apps/api/wrangler.jsonc
npm run deploy:api
```

The Sarvam key is stored as a Cloudflare secret, never in the repo or the app.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Couldn't open Inko's data" on the web | Use Chrome, Edge or Firefox. Private windows may block the browser storage SQLite needs. |
| Phone can't reach the dev server | Same Wi-Fi for both, or run `npx expo start --tunnel` in `apps/mobile`. |
| Me says Supabase keys aren't set | Check `apps/mobile/.env` names match `.env.example`, then restart the dev server. |
| Supabase says anonymous sign-ins are disabled | Step 2.2. |
| Web link shows an old version | Run `npm run deploy:web` again; hard-refresh the page. |
| Want a fresh start | **Me → Delete all data on this phone.** It only clears that browser or phone. |
