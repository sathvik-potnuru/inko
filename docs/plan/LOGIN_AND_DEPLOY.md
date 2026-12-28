# Plan: login, voice server protection and deployment

Written 26 Dec 2026.

**Status:** layers 2 to 4 are built, on the branch `accounts-and-voice-limits`. They
pass our tests, and work in a browser with a stand-in for Supabase. **Still to do:** set
up the real Supabase project (layer 1), put everything online (section 8), and test
on real phones.

**Goal:** put Inko online with real accounts: sign up, sign in on any phone, and log
out. People can still try it as a guest, and strangers can't spend our Sarvam credits.

1. [Decisions](#1-decisions)
2. [What exists](#2-what-exists)
3. [The layers](#3-the-layers)
4. [Sign up, sign in and log out](#4-sign-up-sign-in-and-log-out)
5. [Authentication and authorization](#5-authentication-and-authorization)
6. [Repo: what changes where](#6-repo-what-changes-where)
7. [Build steps, layer by layer](#7-build-steps-layer-by-layer)
8. [Putting it online](#8-putting-it-online)
9. [Tests](#9-tests)
10. [Schedule](#10-schedule)
11. [Known limits](#11-known-limits)

## 1. Decisions

| Topic | Decision | Why |
|---|---|---|
| Accounts | **Sign up and sign in with email and password**, built now | The same code works on the web, in Expo Go and in the APK |
| Guests | "Continue as guest" stays on the welcome screen, and a guest can sign up later | Judges can start straight away without losing anything |
| Passwords | Supabase stores them, hashed. Our code never saves or logs them | We don't build the risky part ourselves |
| Google sign-in | After the hackathon | It needs a Google setup and a way back into the app on each platform |
| Voice server | Cloudflare Workers | It's already built and tested for it |
| Database calls | Only from the app, straight to Supabase | Row-level security already protects each person's rows |
| Daily counts | A Durable Object (a small counter on Cloudflare), instead of the `usage_daily` table in the build plan | Exact counts, and the server never needs a Supabase secret key |
| Sarvam keys | One key online, chosen in one place in the code | More keys can be added later without changing the app |

## 2. What exists

| Part | Today |
|---|---|
| Tables, own-rows rules, save functions | Written, not yet run on a real Supabase project |
| Accounts, guests and background sync | Built, switched off until the Supabase keys are set |
| Voice server | Built, with the login check and daily limits. Not online yet |
| Google sign-in, "forgot password" | Not built |

## 3. The layers

```mermaid
flowchart LR
    app["Inko app<br/>SQLite and the token"]
    auth["Supabase Auth<br/>users and tokens"]
    db["Supabase database<br/>own rows only"]
    server["Voice server<br/>Cloudflare Worker"]
    counter["Daily counter<br/>Durable Object"]
    sarvam["Sarvam<br/>Saaras, 105B, Bulbul"]
    app -->|"sign in"| auth
    auth -->|"signed token"| app
    app -->|"workouts + token"| db
    app -->|"voice + token"| server
    auth -.->|"public keys, cached"| server
    server -->|"count this use"| counter
    server -->|"request + Sarvam key"| sarvam
```

| Layer | Job | Never does |
|---|---|---|
| App | Records, saves on the phone, keeps the token, writes the replies | Holds the Sarvam key |
| Supabase Auth | Creates users, signs and renews tokens | Sees voice requests |
| Supabase database | Keeps a copy of workouts, own rows only | Gets calls from the voice server |
| Voice server | Checks the token and limits, calls Sarvam | Stores what people say, or creates users |
| Sarvam | Speech to text, choosing the action, text to speech | Knows who the user is |

**The middleman's code is not inside the app.** It's in the same repo, in its own
folder (`apps/api`), and is deployed separately. The APK and web build contain only
`apps/mobile` and `packages/shared`.

| Thing | Where it lives | Secret? |
|---|---|---|
| User's token | App: SQLite key-value store. Web: browser storage | Yes, to that user |
| Supabase URL and publishable key | Inside the app | No |
| Sarvam key | Cloudflare secret; on a developer's computer, `apps/api/.env` | **Yes** |
| Supabase secret key | Not used anywhere | **Yes** |

## 4. Sign up, sign in and log out

### What the user sees

```mermaid
flowchart TD
    open["App opens"] --> saved{"Is a login saved?"}
    saved -->|yes| home["Home"]
    saved -->|no| welcome["Welcome"]
    welcome --> create["Create account"]
    welcome --> signin["Sign in"]
    welcome --> guest["Continue as guest"]
    create --> setup["Name and weekly goal"]
    guest --> setup
    setup --> home
    signin --> download["Download workouts"]
    download --> home
    home -->|"Me: guest"| save["Create account<br/>keeps the workouts"]
    home -->|"Me: signed in"| logout["Log out"]
    save --> home
    logout --> welcome
```

| Action | What happens | Supabase call |
|---|---|---|
| Create account, new user | Email and password, then name and weekly goal | `signUp` |
| Create account, guest | The email and password are added to the **same user ID**, so workouts stay | `updateUser` |
| Sign in | Checks the password, then downloads the person's data | `signInWithPassword` |
| Continue as guest | An account with no email | `signInAnonymously` |
| Stay signed in | The app keeps the token and renews it | Done by the library |
| Log out | See below. Guests don't see it, because they couldn't get back in | `signOut` |
| Delete my data | Deletes the phone's data **and** the cloud copy. Today it clears only the phone | Deletes own rows |

A guest must never go through `signUp`: that makes a second user and leaves the
guest's workouts behind.

With no internet, a signed-in person can still use the app. Creating an account and
signing in need internet.

### Messages for problems

| Problem | Message |
|---|---|
| Wrong email or password | "Email or password is wrong." It doesn't say which one, so nobody can test who has an account |
| Email already used | "This email has an account. Sign in instead." |
| Password under 8 characters | Shown before sending |
| No internet | "You're offline. Try again, or continue as guest." |

### Downloading workouts after sign in

Today the app only uploads, so without this a new phone would be empty.

1. Get the profile, routines and workouts. The database returns only the person's own.
2. Save them all to the device's database in one step, so a lost connection never leaves half.
3. If a guest signs in to an existing account, ask whether to add this phone's
   workouts to it. Added ones get **new IDs**, because the old rows belong to the
   guest and the database would refuse changes to them.
4. Leave out unchanged sample routines, or everyone would get Push 1 twice.

### Log out, in this order

1. Upload unsaved changes. If that fails, warn the user and let them cancel.
2. If a workout is in progress, ask to finish or discard it.
3. Sign out of Supabase, which removes the token from the phone.
4. Clear the phone's data, so the next person can't see it.
5. Show the welcome screen. No new guest is made until someone chooses it.

The voice server treats everyone the same, because guests and signed-in people have
the same kind of token.

## 5. Authentication and authorization

| | Question | Done by |
|---|---|---|
| Authentication | Who are you? | Supabase checks the password and signs the token. The database and voice server each check it |
| Authorization, workouts | May you reach this row? | Row-level security in Supabase |
| Authorization, voice | May you use voice now? | The voice server, using the daily limits |

There's one login and one token. The two checks aren't duplicates: voice requests
never pass through Supabase, so the voice server must check them itself.

One spoken command makes two requests, and both follow this path:

```mermaid
flowchart TD
    request["Request with token"] --> token{"Signature, expiry and<br/>issuer all correct?"}
    token -->|no| e401["401 login_required"]
    token -->|yes| valid{"Size and format OK?"}
    valid -->|no| e400["400 or 413"]
    valid -->|yes| limit{"Under both daily limits?"}
    limit -->|no| e429["429 daily_limit"]
    limit -->|yes| key["Pick the Sarvam key"]
    key --> sarvam["Call Sarvam"]
```

| Request | Sarvam calls |
|---|---|
| `POST /v1/commands` | Saaras (speech to text), then 105B (choose the action), sometimes 105B twice |
| `POST /v1/speech` | Bulbul (text to speech) |

## 6. Repo: what changes where

Only files that change are listed. The folders stay as they are.

```
inko/
├── apps/
│   ├── mobile/                      THE APP (goes to Cloudflare Pages and the APK)
│   │   ├── .env                     NEW, not in git: Supabase URL and key, server address
│   │   ├── app.json                 CHANGE: header for Safari
│   │   ├── metro.config.js          CHANGE: header for Safari
│   │   ├── public/_headers          CHANGE: header for Safari
│   │   ├── src/lib/
│   │   │   ├── supabase.ts          CHANGE: one shared sign-in, getAccessToken()
│   │   │   ├── voiceApi.ts          CHANGE: send the token, renew and retry once on 401
│   │   │   ├── voiceText.ts         CHANGE: two new messages in three languages
│   │   │   ├── sync.ts              CHANGE: delete the cloud copy
│   │   │   ├── account.ts           NEW: create account, sign in, log out
│   │   │   └── download.ts          NEW: get the person's data from Supabase
│   │   ├── src/store.ts             CHANGE: remember which account this phone uses
│   │   ├── src/db/                  CHANGE: swap all data in one step
│   │   ├── src/app/_layout.tsx      CHANGE: add the account screen
│   │   ├── src/app/welcome.tsx      CHANGE: create account, sign in or guest
│   │   ├── src/app/account.tsx      NEW: the email and password form
│   │   ├── src/app/(tabs)/me.tsx    CHANGE: account section, log out, delete my data
│   │   └── test/                    NEW: account, download, supabase and voiceApi tests
│   │
│   └── api/                         THE MIDDLEMAN (goes to Cloudflare Workers)
│       ├── .env                     Not in git: Sarvam key for local use
│       ├── package.json             CHANGE: add jose; serve the test page only locally
│       ├── wrangler.jsonc           CHANGE: settings, counter, no public folder
│       ├── public/                  CHANGE: local only, never uploaded
│       ├── src/
│       │   ├── index.ts             CHANGE: run the checks before each /v1/ route
│       │   ├── auth.ts              NEW: check the token, return the user ID
│       │   ├── limits.ts            NEW: the counting rules, with no Cloudflare code
│       │   ├── dailyUse.ts          NEW: the Durable Object that stores the counts
│       │   ├── worker.ts            NEW: what Cloudflare runs: index.ts and the counter
│       │   └── sarvam/keys.ts       NEW: choose the Sarvam key
│       └── test/                    NEW: access.test.ts, for login and limits
│
├── packages/shared/src/commands.ts  CHANGE: add login_required and daily_limit errors
├── supabase/migrations/             No change: the rules already cover accounts
├── LAUNCH.md                        CHANGE: the new deploy steps
└── CONTEXT.md                       CHANGE: record these decisions
```

Error codes go in `packages/shared` because the server sends them and the app shows
them. If only one side changes, the type check fails.

## 7. Build steps, layer by layer

### Layer 1: Supabase (dashboard, no code)

1. Create the project. Turn on **email** and **anonymous sign-ins**, and set the
   shortest password to 8 characters.
2. In **JWT signing keys**, check that the current key is ES256 or RS256. If it is
   the older shared secret, migrate and rotate it. The voice server can only check
   tokens that have a public key.
3. Run `supabase/migrations/20261226000000_core_app.sql` in the SQL editor.
4. Copy the project URL and publishable key into `apps/mobile/.env`.
5. Before judging, raise the guest sign-in limit. It's 30 an hour for each IP
   address, and judges on one Wi-Fi may share an address.

6. Turn **Confirm email** off for the hackathon. Supabase's built-in email sends 2
   messages an hour, and only to our own team, so nobody else could sign up. Turn it
   on once we have our own email service.

Leave CAPTCHA off: sign-in would fail until the app supports it.

### Layer 2: the app

1. **One shared sign-in.** Sync and voice can both call `ensureGuest()` at first
   start, which could make two guests. Both should wait for the same sign-in.
2. **`getAccessToken()`** returns a current token. The Supabase library renews an
   expired one.
3. **Send it** in `sendClip` and `fetchSpeech` as `Authorization: Bearer <token>`.
4. **On 401,** renew the token and try once more. The clip is kept.
5. **On 429,** say that today's voice limit is reached. Touch still works.
6. **Accounts:** build `account.ts`, the form, and the account section in Me.
7. **Download:** build `download.ts`, then use it after sign in.
8. **Log out:** build it last, because it's only safe once download works.
9. **Safari:** change `credentialless` to `require-corp` in three files. Safari
   doesn't support the current value, so SQLite may not open there. Then check
   sync, voice and fonts again.

### Layer 3: the voice server

**Token check (`auth.ts`).** Uses the `jose` library and Supabase's public keys:

```ts
const { payload } = await jwtVerify(token, keys, {
  issuer: `${supabaseUrl}/auth/v1`, // only our project
  audience: "authenticated",        // signed-in users, including guests
  algorithms: ["ES256", "RS256"],   // refuse anything unexpected
});
return payload.sub;                 // the user ID
```

- If `SUPABASE_URL` is missing, refuse everyone.
- `npm run dev:api` sets `DEV_SKIP_LOGIN` for local work, so voice works without
  Supabase. `npm run dev:api:login` checks logins like the online server. The setting
  must never be in `wrangler.jsonc`.

**Daily limits (`limits.ts`, `dailyUse.ts`)**

| | Each person | Everyone |
|---|---|---|
| Commands a day | 25 | 1,500 |
| Spoken replies a day | 25 | 1,500 |
| Sarvam credits a day, voice and plans | | 300 |
| Commands a month | | 10,000 |
| Spoken replies a month | | 10,000 |
| Plan files a month | | 200 |

- One Durable Object per day holds all of that day's counts, so both limits are
  checked in one step and two requests can't slip past together.
- A new day starts at 4 AM IST. The old day's counts are deleted.
- Count before calling Sarvam, so a failed call also counts.
- **The limit for everyone is the real safety net,** because one person can make
  several guests.
- Cloudflare's own rate limiter can't do this: it covers only 10 or 60 seconds, and
  its counts are approximate.

### Layer 4: from the server to Sarvam

`keys.ts` is the only place that reads the Sarvam key. For now it returns
`SARVAM_API_KEY`. The code that calls Sarvam already takes the key as an option, so
it doesn't change.

| Later rule | When to use it |
|---|---|
| Backup key when the first has no credits (402) | We have more than one key that we're allowed to use |
| One key for each customer | Gyms use their own Sarvam accounts |
| Another provider when Sarvam is down | Voice must always work |

Keys on one Sarvam account share the same limits and credits, so rotating them gains
nothing. **Ask the organisers before using teammates' accounts together:** Sarvam's
terms don't allow using another person's account.

## 8. Putting it online

The app has the server addresses built in, so the servers go first.

### Step 1: settings in `wrangler.jsonc`

```jsonc
{
  "name": "inko-api",
  "main": "src/worker.ts",
  "compatibility_date": "2026-12-01",
  // Public values only. The Sarvam key is a secret, never a setting here.
  "vars": {
    "SUPABASE_URL": "https://<project>.supabase.co",
    "APP_ORIGIN": "https://<web link>",
    "USER_DAILY_LIMIT": "60",
    "TOTAL_DAILY_LIMIT": "1500"
  },
  "durable_objects": { "bindings": [{ "name": "DAILY_USE", "class_name": "DailyUse" }] },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["DailyUse"] }],
  "dev": { "port": 8790 }
}
```

The `assets` line goes away, so nothing in `public/` is uploaded. The local script
uses `wrangler dev --assets ./public`, which keeps the test page on our computers.

### Step 2: put the middleman on Cloudflare

Run from the main folder of the repo.

| Order | Command | What it does |
|---|---|---|
| 1 | `npx wrangler login` | Opens the browser to sign in to Cloudflare |
| 2 | `npm run check` | Type checks and tests |
| 3 | `npm run deploy:api` | Uploads `apps/api` and prints its address |
| 4 | `npx wrangler secret put SARVAM_API_KEY --config apps/api/wrangler.jsonc` | Asks for the key and stores it encrypted |

Between 3 and 4 the server is online without a key, so voice requests fail safely.

Check that `/health` shows `{"ok":true}`, and that a voice request without a token
gets 401. **Don't continue if it gets anything else.**

### Step 3: web link

1. Put the server's address in `apps/mobile/.env` as `EXPO_PUBLIC_API_URL`.
2. Run `npm run deploy:web`.
3. If the link differs from `APP_ORIGIN`, fix it and run `npm run deploy:api` again.
   Browsers block voice when they don't match.

### Step 4: Android APK

1. In Expo's `preview` environment, set all three `EXPO_PUBLIC_` values. Without the
   server address, the app has no mic button.
2. Run `npm run build:apk` and install it from the link it prints.

An installed iPhone app needs a paid Apple Developer account and TestFlight, so
iPhone users get the web link for now.

### If something goes wrong

| Problem | Do this |
|---|---|
| A bad server version is online | `npx wrangler rollback --config apps/api/wrangler.jsonc` |
| Credits are draining | Lower `TOTAL_DAILY_LIMIT` and deploy again. `0` turns voice off |
| The Sarvam key leaks | Make a new key, run `secret put` with it, then delete the old one |

## 9. Tests

| Area | Test |
|---|---|
| Token | Missing, fake, expired, from another project or signed with another algorithm: refused, and Sarvam isn't called |
| Missing setting | Without `SUPABASE_URL`, everyone is refused |
| Limits | The 61st command is refused, the limit for everyone works, and counts start again at 4 AM IST |
| App | Two sign-ins at once make one guest; on 401 the token is renewed and the clip is kept |
| Create account | A guest with workouts keeps the same user ID and every workout |
| Sign in | On a second phone, every workout and routine appears once. A wrong password is refused |
| Log out | Unsaved changes are uploaded first, then nothing of that person is left on the phone |
| Database | Two people can't read or change each other's workouts |
| Upload | The trial deploy shows no public files |
| Real devices | New user on the web link, an iPhone and an Android phone: log by touch and voice, go offline and back |

## 10. Schedule

| Day | Account owner | Code |
|---|---|---|
| 27 Dec | Supabase and Cloudflare accounts, layer 1 | Token check, limits and Sarvam key first, then create account, sign in, download and log out |
| 28 Dec | Expo account, testing on real phones | Server, web link and APK online by midday, then fix what testing finds |
| 29 Dec | Video, submission by 10 PM | Fixes only, no new features after 6 PM |

If download isn't reliable by midday on 28 Dec, hide sign in and log out, and keep
guests and "Create account". Losing someone's workouts is worse than a missing button.
**Never put the voice server online without
the token check and limits.** The app works without voice; it just has no mic button.

## 11. Known limits

- **No "forgot password" yet.** It needs our own email service. Until then, someone who
  forgets their password can't get back in.
- **Emails aren't confirmed yet,** so someone could sign up with an address that isn't
  theirs.
- Data downloaded at sign in only in this plan. Devices now keep up with each other: see decision 55 in CONTEXT.md.
- When a guest signs in to an existing account, the guest's old copy stays in Supabase,
  where nobody can reach it.
- After "Delete my account", a token that was already given out works on the voice server
  until it expires, up to 1 hour. There is no data left for it to reach.
- A guest who removes the app or clears the browser can't get their workouts back.
- One person can make several guests and get past the per-person limit.
- A deleted user's token works on the voice server until it expires, up to 1 hour.
- The server can't tell the real app from a copy of it. App checks such as Play
  Integrity can come later.

## Sources

- Supabase: [guest sign-in](https://supabase.com/docs/guides/auth/auth-anonymous), [turning a guest into an account](https://supabase.com/docs/guides/auth/auth-anonymous/convert), [checking tokens](https://supabase.com/docs/guides/auth/jwts), [signing keys](https://supabase.com/docs/guides/auth/signing-keys), [email limits](https://supabase.com/docs/guides/auth/auth-smtp)
- Cloudflare: [rate limiter](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), [secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [Durable Objects on the free plan](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- Sarvam: [keeping the key safe](https://docs.sarvam.ai/api-reference/authentication), [rate limits](https://docs.sarvam.ai/api/getting-started/rate-limits), [terms](https://www.sarvam.ai/terms-of-service)
- Safari: [support for `credentialless`](https://caniuse.com/mdn-http_headers_cross-origin-embedder-policy_credentialless)
