/** Who may use voice, and how much. Tokens are really signed and checked; only the network is replaced. */
import { exportJWK, generateKeyPair, SignJWT, UnsecuredJWT, type CryptoKey } from "jose";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/index";
import { commandCredits, planCredits, speechCredits } from "../src/costs";
import { readLimit, takeOne, takeShared, voiceDay, voiceMonth, type DailyLimits, type VoiceUse } from "../src/limits";

const ISSUER = "https://inko.supabase.co/auth/v1";
let ours: CryptoKey;
let strangers: CryptoKey;
let jwks: object;

beforeAll(async () => {
  const pair = await generateKeyPair("ES256");
  ours = pair.privateKey;
  strangers = (await generateKeyPair("ES256")).privateKey;
  jwks = { keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "ES256", use: "sig" }] };
});

/** A token like Supabase's. Each test changes one thing. */
const token = (claims: object = {}, { key = ours, expires = "1h" as string | null } = {}) => {
  const jwt = new SignJWT({ sub: "asha", iss: ISSUER, aud: "authenticated", ...claims }).setProtectedHeader({ alg: "ES256", kid: "k1" });
  return (expires ? jwt.setExpirationTime(expires) : jwt).sign(key);
};

/** Answers as Supabase's key address or as Sarvam, and remembers only the calls to Sarvam. */
function stubNetwork(keys: () => Response = () => Response.json(jwks)) {
  const sarvam = vi.fn(async (_url: string) => new Response("mp3 bytes"));
  vi.stubGlobal("fetch", async (url: string | URL) => (String(url).endsWith("jwks.json") ? keys() : sarvam(String(url))));
  return sarvam;
}

/** Stands in for the Durable Object: one set of counts per day. */
function counter() {
  const days = new Map<string, Map<string, number>>();
  return {
    getByName(day: string) {
      const counts = days.get(day) ?? new Map<string, number>();
      days.set(day, counts);
      return {
        take: async (use: VoiceUse, userId: string, limits: DailyLimits, cost: number) =>
          takeOne({ get: (k) => counts.get(k) ?? 0, set: (k, n) => void counts.set(k, n) }, use, userId, limits, cost),
        takeMonth: async (use: VoiceUse, limit: number) =>
          takeShared({ get: (k) => counts.get(k) ?? 0, set: (k, n) => void counts.set(k, n) }, use, limit),
      };
    },
  };
}

let env: Record<string, unknown>;
beforeEach(() => {
  env = {
    SARVAM_API_KEY: "test-key",
    SUPABASE_URL: "https://inko.supabase.co",
    USER_DAILY_LIMIT: "2",
    TOTAL_DAILY_LIMIT: "3",
    TOTAL_DAILY_CREDITS: "300",
    MONTHLY_LIMIT: "100",
    DAILY_USE: counter(),
  };
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const speak = (authorization?: string, body: object = { text: "Set 1.", lang: "en", voice: "male" }) =>
  app.request(
    "/v1/speech",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:8081", ...(authorization ? { Authorization: authorization } : {}) },
      body: JSON.stringify(body),
    },
    env,
  );
const speakAs = async (sub: string, body?: object) => (await speak(`Bearer ${await token({ sub })}`, body)).status;

describe("login", () => {
  it("lets in someone with a token from our project", async () => {
    const sarvam = stubNetwork();
    expect((await speak(`Bearer ${await token()}`)).status).toBe(200);
    expect(sarvam).toHaveBeenCalledOnce();
  });

  it.each<[string, () => Promise<string | undefined>]>([
    ["no token", async () => undefined],
    ["something that isn't a token", async () => "Bearer hello"],
    ["a token without Bearer", async () => token()],
    ["a token signed by someone else", async () => `Bearer ${await token({}, { key: strangers })}`],
    ["an expired token", async () => `Bearer ${await token({}, { expires: "-1m" })}`],
    ["a token that never expires", async () => `Bearer ${await token({}, { expires: null })}`],
    ["a token from another project", async () => `Bearer ${await token({ iss: "https://other.supabase.co/auth/v1" })}`],
    ["a token for something else", async () => `Bearer ${await token({ aud: "anon" })}`],
    ["a token without a person", async () => `Bearer ${await token({ sub: undefined })}`],
    ["an unsigned token", async () => `Bearer ${new UnsecuredJWT({ sub: "asha", iss: ISSUER, aud: "authenticated" }).setExpirationTime("1h").encode()}`],
    [
      "a token signed with a shared secret",
      async () =>
        `Bearer ${await new SignJWT({ sub: "asha", iss: ISSUER, aud: "authenticated" }).setProtectedHeader({ alg: "HS256", kid: "k1" }).setExpirationTime("1h").sign(new Uint8Array(32))}`,
    ],
    [
      "a token whose person was changed",
      async () => {
        const [head, , signature] = (await token()).split(".");
        const [, body] = (await token({ sub: "ravi" })).split(".");
        return `Bearer ${head}.${body}.${signature}`;
      },
    ],
  ])("refuses %s, and never calls Sarvam", async (_name, authorization) => {
    const sarvam = stubNetwork();
    const response = await speak(await authorization());
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: { code: "login_required" } });
    // Without this header the web app couldn't read why it was refused.
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:8081");
    expect(sarvam).not.toHaveBeenCalled();
  });

  it("protects commands too", async () => {
    const sarvam = stubNetwork();
    expect((await app.request("/v1/commands", { method: "POST", body: new FormData() }, env)).status).toBe(401);
    expect(sarvam).not.toHaveBeenCalled();
  });

  it("refuses everyone when the Supabase address isn't set", async () => {
    const sarvam = stubNetwork();
    env.SUPABASE_URL = "";
    expect((await speak(`Bearer ${await token()}`)).status).toBe(401);
    expect(sarvam).not.toHaveBeenCalled();
  });

  it("asks to try again, not to sign in, when Supabase's keys can't be reached", async () => {
    const sarvam = stubNetwork(() => new Response("down", { status: 500 }));
    env.SUPABASE_URL = "https://down.supabase.co";
    const response = await speak(`Bearer ${await token({ iss: "https://down.supabase.co/auth/v1" })}`);
    expect(response.status).toBe(503);
    expect(sarvam).not.toHaveBeenCalled();
  });
});

describe("daily limits", () => {
  it("stops one person at their limit, without stopping others", async () => {
    const sarvam = stubNetwork();
    expect([await speakAs("asha"), await speakAs("asha"), await speakAs("asha")]).toEqual([200, 200, 429]);
    expect(await speakAs("ravi")).toBe(200);
    expect(sarvam).toHaveBeenCalledTimes(3);
  });

  it("stops everyone at the limit for everyone, however many guests someone makes", async () => {
    const sarvam = stubNetwork();
    const answers = [];
    for (const guest of ["a", "b", "c", "d"]) answers.push(await speakAs(guest));
    expect(answers).toEqual([200, 200, 200, 429]);
    expect(sarvam).toHaveBeenCalledTimes(3);
  });

  it("doesn't count a malformed request", async () => {
    stubNetwork();
    for (let i = 0; i < 5; i++) expect(await speakAs("asha", { text: "" })).toBe(400);
    expect(await speakAs("asha")).toBe(200);
  });

  it("starts again the next day", async () => {
    stubNetwork();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-27T22:00:00Z") }); // 3:30 AM in India
    expect([await speakAs("asha"), await speakAs("asha"), await speakAs("asha")]).toEqual([200, 200, 429]);
    vi.setSystemTime(new Date("2026-12-27T22:31:00Z")); // 4:01 AM
    expect(await speakAs("asha")).toBe(200);
  });

  it("refuses everyone when the counter is missing or the limit is 0", async () => {
    const sarvam = stubNetwork();
    env.TOTAL_DAILY_LIMIT = "0";
    expect(await speakAs("asha")).toBe(429);
    env.TOTAL_DAILY_LIMIT = "3";
    delete env.DAILY_USE;
    expect(await speakAs("asha")).toBe(429);
    expect(sarvam).not.toHaveBeenCalled();
  });

  it("stops everyone at the month's limit, on any day, until the next month", async () => {
    const sarvam = stubNetwork();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    env.MONTHLY_LIMIT = "3";
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-29T12:00:00Z") });
    // The third is over Asha's own limit, so it doesn't use up the month.
    expect([await speakAs("asha"), await speakAs("asha"), await speakAs("asha")]).toEqual([200, 200, 429]);
    vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));
    expect([await speakAs("ravi"), await speakAs("meena")]).toEqual([200, 429]);
    expect(sarvam).toHaveBeenCalledTimes(3);
    vi.setSystemTime(new Date("2027-01-01T12:00:00Z"));
    expect(await speakAs("meena")).toBe(200);
  });

  it("refuses everyone when the month's limit is missing", async () => {
    const sarvam = stubNetwork();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    delete env.MONTHLY_LIMIT;
    expect(await speakAs("asha")).toBe(429);
    expect(sarvam).not.toHaveBeenCalled();
  });

  it("stops everyone when the day's credits are used, and starts again the next day", async () => {
    const sarvam = stubNetwork();
    env.TOTAL_DAILY_CREDITS = "1";
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-29T12:00:00Z") });
    // 300 characters cost 0.6 credits, so a second one doesn't fit but a short one still does.
    const long = { text: "a".repeat(300), lang: "en", voice: "male" };
    expect([await speakAs("asha", long), await speakAs("ravi", long), await speakAs("ravi")]).toEqual([200, 429, 200]);
    expect(sarvam).toHaveBeenCalledTimes(2);
    vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));
    expect(await speakAs("ravi", long)).toBe(200);
    delete env.TOTAL_DAILY_CREDITS;
    expect(await speakAs("meena")).toBe(429);
  });

  it("adds voice and plans to the same credits, without going over", () => {
    const counts = new Map<string, number>();
    const store = { get: (k: string) => counts.get(k) ?? 0, set: (k: string, n: number) => void counts.set(k, n) };
    const limits = { each: 99, everyone: 99, credits: 10 };
    expect(takeOne(store, "plans", "asha", limits, planCredits(9))).toBe(true);
    expect(takeOne(store, "plans", "ravi", limits, planCredits(2))).toBe(false);
    for (let i = 0; i < 10; i++) expect(takeOne(store, "commands", "ravi", limits, 0.1)).toBe(true);
    expect(takeOne(store, "commands", "ravi", limits, 0.1)).toBe(false);
  });

  it("estimates what a request costs", () => {
    expect(commandCredits(0)).toBeCloseTo(0.06);
    expect(commandCredits(30_000)).toBeCloseTo(0.12); // 5 seconds from the app
    expect(commandCredits(6_000_000)).toBeCloseTo(0.305); // never more than 30 seconds
    expect(speechCredits("a".repeat(40))).toBeCloseTo(0.08);
  });

  it("changes the month at 4 AM in India", () => {
    expect(voiceMonth(Date.parse("2027-01-01T03:59:00+05:30"))).toBe("2026-12");
    expect(voiceMonth(Date.parse("2027-01-01T04:00:00+05:30"))).toBe("2027-01");
  });

  it("counts commands and spoken replies separately", () => {
    const counts = new Map<string, number>();
    const store = { get: (k: string) => counts.get(k) ?? 0, set: (k: string, n: number) => void counts.set(k, n) };
    const limits = { each: 1, everyone: 9, credits: 9 };
    expect(takeOne(store, "commands", "asha", limits, 0)).toBe(true);
    expect(takeOne(store, "commands", "asha", limits, 0)).toBe(false);
    expect(takeOne(store, "speech", "asha", limits, 0)).toBe(true);
  });

  it("changes the day at 4 AM in India", () => {
    expect(voiceDay(Date.parse("2026-12-27T03:59:00+05:30"))).toBe("2026-12-26");
    expect(voiceDay(Date.parse("2026-12-27T04:00:00+05:30"))).toBe("2026-12-27");
  });

  it.each([["60", 60], ["0", 0], [undefined, 0], ["", 0], ["lots", 0], ["-5", 0]])("reads the setting %s as %s", (setting, limit) => {
    expect(readLimit(setting)).toBe(limit);
  });
});
