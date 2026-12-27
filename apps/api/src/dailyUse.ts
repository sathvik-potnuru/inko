import { DurableObject } from "cloudflare:workers";
import { takeOne, type DailyLimits, type VoiceUse } from "./limits";

/** Long enough that the day is over everywhere before its counts are deleted. */
const KEEP_MS = 48 * 60 * 60 * 1000;

/**
 * Holds one day's voice counts. Each day has its own object, so a new day starts
 * at zero by itself.
 *
 * It's a Durable Object because Cloudflare runs exactly one of each in the
 * world. All requests are counted in one place, so two that arrive together
 * can't both take the last use.
 */
export class DailyUse extends DurableObject {
  /** Counts one use. Returns false if a limit is reached. */
  async take(use: VoiceUse, userId: string, limits: DailyLimits): Promise<boolean> {
    const { kv } = this.ctx.storage;
    const allowed = takeOne(
      { get: (key) => kv.get<number>(key) ?? 0, set: (key, count) => kv.put(key, count) },
      use,
      userId,
      limits,
    );
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
    return allowed;
  }

  /** Cloudflare calls this when the time set above comes. */
  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
