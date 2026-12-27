/**
 * The only place that picks a Sarvam key. There is one today. If we ever need a
 * backup key, or one for each customer, only this file changes.
 *
 * @returns the key, or "" if it isn't set. Requests then fail as "voice_unavailable".
 */
export function sarvamKey(env: { SARVAM_API_KEY?: string }): string {
  return env.SARVAM_API_KEY ?? "";
}
