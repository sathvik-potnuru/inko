import { beforeEach, describe, expect, it, vi } from "vitest";
import { RESET_TEXT } from "../src/lib/resetText";
import { SIGN_IN_TEXT } from "../src/lib/signInText";

class ApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
class Offline extends Error {}
const auth = vi.hoisted(() => ({ resetPasswordForEmail: vi.fn(), setSession: vi.fn(), updateUser: vi.fn(), signOut: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({
  isAuthApiError: (e: unknown) => e instanceof ApiError,
  isAuthRetryableFetchError: (e: unknown) => e instanceof Offline,
  isAuthWeakPasswordError: () => false,
}));
vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("../src/lib/supabase", () => ({ temporaryClient: () => ({ auth }) }));
vi.mock("../src/lib/shareWorkout", () => ({ INKO_LINK: "https://inko.example" }));
const { readResetLink, sendResetLink, setNewPassword } = await import("../src/lib/resetPassword");

const LINK = { access_token: "a", refresh_token: "r" };
beforeEach(() => {
  for (const f of Object.values(auth)) f.mockReset().mockResolvedValue({ error: null });
});

it("reads the link from the email, and nothing else", () => {
  expect(readResetLink("#access_token=a&refresh_token=r&type=recovery&expires_in=3600")).toEqual(LINK);
  expect(readResetLink("#error=access_denied&error_code=otp_expired")).toBe("expired");
  expect(readResetLink("#access_token=a&refresh_token=r&type=signup")).toBeNull();
  expect(readResetLink("#access_token=a&type=recovery")).toBeNull();
  expect(readResetLink("")).toBeNull();
});

describe("asking for a link", () => {
  it("sends it to the website, also from the app", async () => {
    expect(await sendResetLink(" ravi@example.com ")).toBeNull();
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("ravi@example.com", { redirectTo: "https://inko.example/reset" });
  });

  it("doesn't tell whether the email has an account", async () => {
    for (const code of ["over_email_send_rate_limit", "user_not_found"]) {
      auth.resetPasswordForEmail.mockResolvedValue({ error: new ApiError(code) });
      expect(await sendResetLink("ravi@example.com")).toBeNull();
    }
  });

  it("says when there's no internet or it was tried too often", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: new Offline() });
    expect(await sendResetLink("ravi@example.com")).toBe("offline");
    auth.resetPasswordForEmail.mockResolvedValue({ error: new ApiError("over_request_rate_limit") });
    expect(await sendResetLink("ravi@example.com")).toBe("tooMany");
  });
});

describe("setting the new password", () => {
  it("saves it, then signs every phone out", async () => {
    expect(await setNewPassword(LINK, "correct horse")).toBeNull();
    expect(auth.setSession).toHaveBeenCalledWith(LINK);
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "correct horse" });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "global" });
  });

  it("changes nothing with an old link or without internet", async () => {
    auth.setSession.mockResolvedValue({ error: new ApiError("bad_jwt") });
    expect(await setNewPassword(LINK, "correct horse")).toBe("linkExpired");
    auth.setSession.mockResolvedValue({ error: new Offline() });
    expect(await setNewPassword(LINK, "correct horse")).toBe("offline");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("accepts the old password typed again", async () => {
    auth.updateUser.mockResolvedValue({ error: new ApiError("same_password") });
    expect(await setNewPassword(LINK, "correct horse")).toBeNull();
  });
});

it("has the words in every language, in its own script", () => {
  const letters: Record<string, RegExp> = { hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, te: /[ఀ-౿]/, ta: /[஀-௿]/, kn: /[ಀ-೿]/, ml: /[ഀ-ൿ]/, bn: /[ঀ-৿]/, gu: /[઀-૿]/, pa: /[਀-੿]/, or: /[଀-୿]/ };
  expect(Object.keys(RESET_TEXT).sort()).toEqual(Object.keys(SIGN_IN_TEXT).sort());
  for (const [lang, texts] of Object.entries(RESET_TEXT)) {
    for (const text of Object.values(texts)) expect(text).toMatch(letters[lang] ?? /^[\x20-\x7e]+$/);
  }
});
