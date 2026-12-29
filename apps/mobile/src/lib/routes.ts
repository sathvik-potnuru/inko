/**
 * Who may open which page. The root layout (src/app/_layout.tsx) turns these lists
 * into Expo Router's guards, so a page is protected before it's drawn, however it was
 * opened: a tap, a typed address, a refresh or the browser's back button.
 *
 * One list here is easier to check than a redirect in every page, where a new page
 * could forget it. Every page must be in exactly one list; test/routes.test.ts checks that.
 *
 * This only decides what's shown. What keeps someone's data safe is Supabase's
 * row-level security, because anyone can change code that runs in their own browser.
 */

/** Only before someone is in. After that they open Home instead. */
export const BEFORE_PAGES = ["welcome"] as const;

/** Only once someone is in. Before that they open the welcome screen instead. "(tabs)" holds the main pages. */
export const INSIDE_PAGES = [
  "(tabs)",
  "workout",
  "warmup",
  "exercises",
  "exercise/[id]",
  "equipment/[id]",
  "muscle/[id]",
  "routine/[id]",
  "plan",
  "scan",
  "log",
  "records",
  "recap",
  "history/index",
  "history/[id]",
  "friends",
  "space/new",
  "space/[id]",
  "appearance",
] as const;

/**
 * Pages both kinds of people need, so they have no guard:
 * - account: guests create an account from Me. The page itself sends away people who have one (`needsAccountPage`).
 * - google: Google sends people back here in the middle of signing in, when the answer is about to change.
 * - reset: the link in the email must also open in a browser that is signed in.
 * - demo: only passes on to Home.
 * - about: the website's showcase page. Visitors arrive there, and anyone can open it later.
 */
export const OPEN_PAGES = ["account", "google", "reset", "demo", "about"] as const;

/**
 * True once someone is in: with an account, as a guest, or in the demo. The name is
 * the last thing the welcome screen asks for, so having one means it's done. An
 * account isn't needed, because guests use the whole app.
 */
export const isIn = (profile: { name: string }): boolean => profile.name.length > 0;

/**
 * Whether the page for signing in has anything to offer.
 *
 * @param accountEmail this phone's account, or null for a guest or someone new
 * @param mode the address's `mode`. "again" is for an account whose login ended, so it's still let in.
 */
export const needsAccountPage = (accountEmail: string | null, mode: string | undefined): boolean => accountEmail === null || mode === "again";
