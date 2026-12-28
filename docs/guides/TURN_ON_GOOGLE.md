# Turn on Google sign-in for the live site

For whoever owns our live Supabase project. It needs no Cloudflare changes, and Google
Cloud is free. Do the steps in order: **turning Google on in step 5 is the switch** that
makes the button appear.

To set up your own copy of Inko instead, follow [LAUNCH.md](../../LAUNCH.md#sign-in-with-google-optional).

| Step | Where | When |
|---|---|---|
| 1. Run two SQL files | Supabase | **Before** merging `google-sign-in` |
| 2. Merge | GitHub | After step 1 |
| 3. Create the Google client | Google Cloud | Any time |
| 4. Set the addresses | Supabase | Before step 5 |
| 5. Turn Google on | Supabase | Last |
| 6. Try it | The live site | After step 5 |

## 1. Run two SQL files

In the live project's **SQL Editor**, run each file once, in this order:

1. [20261227030000_google_accounts.sql](../../supabase/migrations/20261227030000_google_accounts.sql)
   keeps strangers out of accounts that Google is added to.
2. [20261227040000_delete_account.sql](../../supabase/migrations/20261227040000_delete_account.sql)
   lets people delete their account. Without it, "Delete my account" fails as soon as the
   new app is live.

"Success. No rows returned" is right. A warning about a destructive query is expected,
because both contain a `delete`. Running them deletes nobody.

They come after the four older files. If the **Table Editor** doesn't show `spaces`, run
the older ones first: see [LAUNCH.md](../../LAUNCH.md#2-supabase-cloud-copy-of-the-data).

## 2. Merge the pull request

GitHub runs the tests and deploys the app. The Google button stays hidden for now.

## 3. Create the Google client

First copy the **Callback URL** from the live Supabase project: **Authentication → Sign In /
Providers → Google**. Google calls it the redirect URI.

Then, in the [Google Cloud Console](https://console.cloud.google.com/auth/overview), with your
own account:

1. Create a project, such as `inko`. If it asks for billing, skip that.
2. Set up the consent screen: app name **Inko**, your email, audience **External**. Leave the
   scopes as they are.
3. Under **Clients**, create a client of type **Web application** with:

   | Field | Value |
   |---|---|
   | Authorized JavaScript origins | `https://inko-gym.pages.dev` |
   | Authorized redirect URIs | The Callback URL you copied from Supabase |

4. Keep the client ID and secret open for step 5. **The secret goes only into Supabase,** never
   into the repo, the app or a chat.

## 4. Set the addresses in Supabase

Under **Authentication → URL Configuration**:

| Field | Value |
|---|---|
| Site URL | `https://inko-gym.pages.dev` |
| Redirect URLs, for the website | `https://inko-gym.pages.dev/**` |
| Redirect URLs, for the test site | `https://staging.inko-gym.pages.dev/**` |
| Redirect URLs, for the installed app | `inko://google` |

Without its own line, the test site or the app ends up on the website after Google.
Google Cloud needs nothing for them.

## 5. Turn Google on

Under **Authentication → Sign In / Providers**:

1. Turn on **Allow manual linking**. Guests need it to keep their workouts.
2. Check that **Allow anonymous sign-ins** is still on.
3. Open **Google**, paste the client ID and secret, turn it on and save.

## 6. Try it on the live site

Open https://inko-gym.pages.dev and refresh. The button should be there.

- [ ] **New person:** continue with Google. It asks for a name, then opens Home.
- [ ] **Guest:** log a workout as a guest, then **Me → Create account → Continue with Google**.
      The workout is still there.
- [ ] **Again:** log out and continue with Google. The workouts come back.
- [ ] **Delete:** **Me → Delete my account**. The email is gone from **Authentication → Users**.
- [ ] **Installed app:** the same four on an Android phone. Use the APK, because Google can't come back
      to Expo Go: its link opens the installed Inko.

## If something goes wrong

**Turning Google off in Supabase hides the button at once** for anyone who opens or refreshes
the page. Email, password and guests keep working.

| Problem | Fix |
|---|---|
| No button after a refresh | Google isn't turned on, or the merge hasn't finished deploying |
| Google says `redirect_uri_mismatch` | The redirect URI in Google must match Supabase's Callback URL exactly |
| It comes back to the wrong page | Check the Redirect URLs in step 4 |
| In the app, Google ends on the website instead of in Inko | `inko://google` is missing from the Redirect URLs in step 4 |
| A guest gets "Google sign-in didn't finish" or "Something went wrong" | Turn on **Allow manual linking** |
| "Your account couldn't be deleted" although you're online | Run the second file in step 1 |

Google's page shows our Supabase address instead of "Inko" until Google verifies our brand.
That's expected.
