import { DurableObject } from "cloudflare:workers";
import { takeOne, takeShared, type CountStore, type DailyLimits, type VoiceUse } from "./limits";

/** Long enough that the day is over everywhere before its counts are deleted. */
const KEEP_MS = 48 * 60 * 60 * 1000;
/** Longer than any month, so its counts can't be deleted while they still matter. */
const KEEP_MONTH_MS = 40 * 24 * 60 * 60 * 1000;

/**
 * Holds the voice counts of one day, or of one month. Each has its own object,
 * so a new day or month starts at zero by itself.
 *
 * It's a Durable Object because Cloudflare runs exactly one of each in the
 * world. All requests are counted in one place, so two that arrive together
 * can't both take the last use.
 */
export class DailyUse extends DurableObject {
  /** Counts one use. Returns false if a limit is reached. */
  async take(use: VoiceUse, userId: string, limits: DailyLimits, cost: number): Promise<boolean> {
    const allowed = takeOne(this.counts(), use, userId, limits, cost);
    await this.deleteAfter(KEEP_MS);
    return allowed;
  }

  /** Counts one use in this month's total. Returns false if it's reached. */
  async takeMonth(use: VoiceUse, limit: number): Promise<boolean> {
    const allowed = takeShared(this.counts(), use, limit);
    await this.deleteAfter(KEEP_MONTH_MS);
    return allowed;
  }

  private counts(): CountStore {
    const { kv } = this.ctx.storage;
    return { get: (key) => kv.get<number>(key) ?? 0, set: (key, count) => kv.put(key, count) };
  }

  private async deleteAfter(ms: number): Promise<void> {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + ms);
  }

  /** Cloudflare calls this when the time set above comes. */
  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
