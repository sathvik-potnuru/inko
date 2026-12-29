/**
 * What the app needs from its database, whichever one it is: SQLite in the
 * installed app (open.ts) and IndexedDB on the website (open.web.ts). Only
 * persist.ts uses it.
 */
import type { DayLog, Post, Profile, Routine, SyncOp, Workout } from "../lib/types";
import type { Everything, Loaded } from "./repo";

/** Saves one thing. */
export interface Saves {
  saveProfile(profile: Profile): Promise<void>;
  saveRoutine(routine: Routine, position: number): Promise<void>;
  deleteRoutine(id: string): Promise<void>;
  /** The workout in progress too. */
  saveWorkout(workout: Workout): Promise<void>;
  deleteWorkout(id: string): Promise<void>;
  savePost(post: Post): Promise<void>;
  deletePost(id: string): Promise<void>;
  saveDay(day: DayLog): Promise<void>;
  deleteDay(id: string): Promise<void>;
  /** @param before the queue as it was, so only the difference has to be written */
  saveQueue(ops: SyncOp[], before: SyncOp[]): Promise<void>;
  /** Saves a bit of app state, or removes it when `value` is null. */
  saveState(key: string, value: string | null): Promise<void>;
}

export interface AppStorage extends Saves {
  loadAll(): Promise<Loaded>;
  /**
   * Saves several things in one step. Only on the website: another tab must never see
   * a finished workout without its entry in the queue, because that looks like one
   * that was deleted on another device (lib/pull.ts).
   */
  together?(tasks: ((saves: Saves) => unknown)[]): Promise<void>;
  /**
   * Swaps everything for another person's data in one step.
   *
   * @param person a new id for whose data this is, so other tabs notice the change
   */
  replaceAll(data: Everything, person: string): Promise<void>;
  /** Only on the website, where several tabs share one database. */
  tabs?: {
    /** Whether another tab saved something since this one last read. */
    changed(): Promise<boolean>;
    /** Calls back soon after another tab saved something. */
    listen(onChange: () => void): void;
  };
}
