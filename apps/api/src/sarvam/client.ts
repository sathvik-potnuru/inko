/**
 * The parts every Sarvam request shares: the key, time limit, one retry and
 * turning HTTP errors into the few cases Inko treats differently.
 */

const BASE_URL = "https://api.sarvam.ai";
const TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 400;

/** Sarvam's docs say these may succeed on a second try. 400, 402 and 403 won't. */
const RETRYABLE_STATUSES = [429, 500, 502, 503];

export type SarvamErrorCode =
  | "no_speech"
  | "too_long"
  | "bad_request"
  | "not_understood"
  | "sarvam_busy"
  | "voice_unavailable"
  | "bad_file"
  | "no_plan"
  | "not_found";

/** A failure the caller can act on by checking `code`, not by reading text. */
export class SarvamError extends Error {
  constructor(
    readonly code: SarvamErrorCode,
    /** Sarvam's HTTP status, if it answered. Safe to log: no user speech in it. */
    readonly status?: number,
    /** Sarvam's own explanation of a 400. Don't log it: it could quote the user. */
    readonly detail = "",
  ) {
    super(`Sarvam failed: ${code}`);
    this.name = "SarvamError";
  }
}

export interface SarvamOptions {
  apiKey: string;
  /** Replaced in tests, so they need no internet, key or credits. */
  fetchFn?: typeof fetch;
  /** How long to wait for each try. */
  timeoutMs?: number;
  /** 1 means a busy answer isn't tried again. */
  tries?: 1 | 2;
}

interface RequestOptions extends SarvamOptions {
  /** Sarvam runs a request with the same key only once, so sending it twice isn't charged twice. */
  idempotencyKey?: string;
}

/**
 * Sends one POST request to Sarvam.
 *
 * It tries at most twice. More tries would leave someone waiting between sets,
 * and the app can offer its own Retry button.
 *
 * @param path for example "/speech-to-text"
 * @param body a form for audio, or a plain object that is sent as JSON
 * @returns a successful response
 * @throws {SarvamError} for every expected failure
 */
export async function postToSarvam(
  path: string,
  body: FormData | Record<string, unknown>,
  options: RequestOptions,
): Promise<Response> {
  return request("POST", path, body, options);
}

/** Reads something from Sarvam, such as whether a job is finished. Same rules as `postToSarvam`. */
export async function getFromSarvam(path: string, options: RequestOptions): Promise<Response> {
  return request("GET", path, undefined, options);
}

async function request(
  method: "GET" | "POST",
  path: string,
  body: FormData | Record<string, unknown> | undefined,
  { apiKey, fetchFn = fetch, timeoutMs = TIMEOUT_MS, tries = 2, idempotencyKey }: RequestOptions,
): Promise<Response> {
  if (!apiKey) throw new SarvamError("voice_unavailable");

  const headers: Record<string, string> = { "api-subscription-key": apiKey };
  // For a form, fetch adds Content-Type itself, with the boundary it needs.
  if (body && !(body instanceof FormData)) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;

  const send = async (): Promise<Response> => {
    try {
      return await fetchFn(BASE_URL + path, {
        method,
        headers,
        ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      // No connection, or no answer in time. We don't retry a timeout because
      // the person has already waited 10 seconds.
      throw new SarvamError("sarvam_busy");
    }
  };

  let response = await send();
  if (tries > 1 && RETRYABLE_STATUSES.includes(response.status)) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    response = await send();
  }
  if (response.ok) return response;

  const { status } = response;
  // 402 means no credits. 403 means a bad key, or 401 on Document AI. Only we can fix those.
  if (status === 401 || status === 402 || status === 403) throw new SarvamError("voice_unavailable", status);
  if (status === 400) {
    throw new SarvamError("bad_request", status, await response.text().catch(() => ""));
  }
  if (status === 413) throw new SarvamError("too_long", status);
  throw new SarvamError("sarvam_busy", status);
}
