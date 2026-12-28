# Plan: confirm emails at sign-up

**Status:** planned, not built. "Confirm email" is off in Supabase today, so anyone can
sign up with an email that isn't theirs.

**Goal:** nobody can make an account with an email they can't open. A new account works
only after the person types a 6-digit code we email them.

**Only sign-up asks for a code.** Signing in stays email and password. "Forgot password"
isn't part of this work: see [Later](#later-forgot-password).

## What breaks if we only turn the setting on

| Case | What happens today |
|---|---|
| New person signs up | Supabase's own email service writes only to our team, 2 emails an hour. Nobody else gets one |
| Guest creates an account | Supabase accepts a password only **after** the email is confirmed. We send both together |
| Email already has an account | Supabase hides this and pretends the sign-up worked. We'd tell the person to wait for an email that never comes |
| Person opens the link in the email | It opens a web page, not the app, and Inko doesn't handle it |

Accounts made before the change should keep working: Supabase confirmed them when they
were created. Guests and signing in don't change.

## Decisions

| Topic | Choice | Why |
|---|---|---|
| When we ask for a code | **At sign-up only** | It proves the person can open that inbox. After that, the password is enough |
| Who enforces it | **Supabase, not the app** | A check only in the app could be skipped by calling Supabase directly |
| Code or link | **6-digit code** | Works the same on web, Android and iPhone. A link has to find its way back into the app, and some email apps open links by themselves and use them up |
| Email service | Our own, connected to Supabase | Needed to email anyone outside the team. On the free plan, new projects also can't change the email's text without one, and we need that to show the code |
| Old and new setting | The app handles **both** | We can put the app online first, then flip the setting, and flip it back if emails fail |
| Password while waiting | Kept only in memory | It's never saved on the phone. If the app closes, the person types it again |

## Which email service

| Option | Needs a domain? | Good for |
|---|---|---|
| **Resend** | Yes | Real use. Free: 100 emails a day, 3,000 a month |
| Brevo | Yes, in practice | Real use. Free: 300 a day. It replaces a Gmail sender address, and such emails may land in spam |
| A Gmail account made for Inko, with an app password | No | Testing only. About 500 a day, but it's one person's mailbox and Google can block it |

**Choice:** Gmail to try it, then a domain with Resend before real users.

## How it will work

```mermaid
flowchart TD
    form["Email + password"] --> who{"Guest?"}
    who -- No --> signup["signUp(email, password)"]
    who -- Yes --> add["updateUser(email)"]
    signup --> now{"Confirmed already?<br/>(setting is off)"}
    add --> now
    now -- No --> code["Type the 6-digit code"]
    code --> check["verifyOtp"]
    check -- "Wrong or old" --> code
    check --> guest{"Was a guest?"}
    now -- Yes --> guest
    guest -- Yes --> pass["updateUser(password)"]
    guest -- No --> done(["Account ready"])
    pass --> done
```

- **New person:** `signUp`, then `verifyOtp` with type `email`.
- **Guest:** `updateUser({ email })`, `verifyOtp` with type `email_change`, then
  `updateUser({ password })`. The user ID and workouts stay the same. They can keep
  using Inko as a guest while they wait.
- **Signing in before confirming:** Supabase answers `email_not_confirmed`. We send a new
  code and show the code screen.

### The code screen

- Shows the email, with **Change email**, and one box for the code.
- **Send again** works after 60 seconds, which is Supabase's own limit.
- Always says: "No email? Check spam. If you already have an account, sign in instead." We
  can't say which it is, or strangers could find out who uses Inko.

### If the app closes halfway

We save the email and the step, never the password. Me then shows **Finish creating your
account**. A guest who confirmed the email but has no password yet is asked for one.
Without this, they'd have an account they can't sign in to.

## Code changes

| File | Change |
|---|---|
| `apps/mobile/src/lib/account.ts` | `createAccount` can answer "code needed". New: `confirmCode`, `sendCodeAgain`. New messages for a wrong or old code and too many emails |
| `apps/mobile/src/app/account.tsx` | Goes to the code screen |
| `apps/mobile/src/app/confirm.tsx` | New: the code screen |
| `apps/mobile/src/app/_layout.tsx` | Adds the new screen |
| `apps/mobile/src/store.ts`, `src/db/persist.ts`, `src/db/repo.ts` | Remember the unfinished sign-up. Logging out clears it |
| `apps/mobile/src/app/(tabs)/me.tsx` | "Finish creating your account" |
| `apps/mobile/test/account.test.ts` | The stand-in for Supabase learns codes, with the setting on and off |

The voice server and the database tables don't change.

## Settings in Supabase

1. **Authentication → SMTP**: turn on custom SMTP and add the service's details. The
   SMTP password goes only here, never in the app, the repo or a chat.
2. **Rate limits**: Supabase starts at 30 emails an hour with our own service. Raise it if
   many people may sign up together.
3. **Email templates**: in **Confirm sign up** and **Change email address**, remove the
   link and show the code: `Your Inko code is {{ .Token }}. Don't share it. If you didn't
   ask for it, ignore this email.`
4. **Sign In / Providers → Email**: turn on **Confirm email**. **Do this last.**

## Order of work

1. New branch `confirm-email`. Build it, with tests for the setting on and off.
2. Make a second free Supabase project for testing, run our SQL file on it, connect the
   email service and turn the setting on there. The live project isn't touched.
3. Test the list below with the local app.
4. Connect the email service to the live project and change its templates.
5. Put the new app online with the setting **still off**, and check sign-up still works.
6. Turn on **Confirm email**, and sign up once with an email outside the team.

**To undo it:** turn **Confirm email** off. The app keeps working. People still waiting for a
code may need to use **Send again** or sign up again.

## What to test

- [ ] New person: right code, wrong code, code older than an hour, Send again
- [ ] Guest with workouts: same user ID, and every workout still there
- [ ] Email that already has an account, as a new person and as a guest
- [ ] App closed before the code, and between the code and the password
- [ ] Sign in before confirming
- [ ] An account made before the change can still sign in
- [ ] Emails arrive in Gmail and Outlook, and not in spam
- [ ] Everything above with the setting off
- [ ] Web, iPhone and Android

## Risks

| Risk | What we do |
|---|---|
| Someone types another person's email | That person gets one email they can ignore. The account can't be used without the code |
| Accounts made before the change were never checked | They keep working. We can't tell which ones used someone else's email |
| Someone forgets their password | They can't get back in until "Forgot password" is built |
| Emails land in spam or arrive late, so judges can't sign up | Guests never need an email. Flip the setting only after a test outside the team |
| Someone uses our sign-up to send many emails | Supabase's hourly limit, and 60 seconds between emails to one person |
| The email service's free limit runs out | The app says to try later or continue as a guest |

## Later: forgot password

It uses the same email service and code screen: `resetPasswordForEmail`, `verifyOtp` with
type `recovery`, a new password, then the normal sign-in, which downloads the workouts.
Build it soon after this, and then remove "Inko can't reset it for you yet" from sign-up.

## When

**Build and test it before 29 Dec only if there's time. Turn it on for the live site after
judging.** It adds an outside service to the first thing a new person does.

## Sources

Supabase, read on 27 Dec 2026:
[custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp),
[email templates](https://supabase.com/docs/guides/auth/auth-email-templates),
[turning a guest into an account](https://supabase.com/docs/guides/auth/auth-anonymous/convert),
[rate limits](https://supabase.com/docs/guides/auth/rate-limits).
Email services: [Resend's limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits),
[Brevo's free plan](https://www.brevo.com/free-smtp-server),
[Brevo on Gmail senders](https://help.brevo.com/hc/en-us/articles/14925263522578),
[Gmail's limits](https://developer.nylas.com/docs/cookbook/email/gmail-smtp-settings/), from
another company's guide.
