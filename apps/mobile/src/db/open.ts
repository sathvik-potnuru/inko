/** Opens the installed app's database: SQLite, in a file on the phone. The website uses open.web.ts. */
import { openDatabaseAsync } from "expo-sqlite";
import * as repo from "./repo";
import type { AppStorage } from "./storage";

export async function openStorage(): Promise<AppStorage> {
  const db = await openDatabaseAsync("inko.db");
  await repo.migrate(db);
  return {
    loadAll: () => repo.loadAll(db),
    saveProfile: (p) => repo.saveProfile(db, p),
    saveRoutine: (r, position) => repo.saveRoutine(db, r, position),
    deleteRoutine: (id) => repo.deleteRoutine(db, id),
    saveWorkout: (w) => repo.saveWorkout(db, w),
    deleteWorkout: (id) => repo.deleteWorkout(db, id),
    savePost: (p) => repo.savePost(db, p),
    deletePost: (id) => repo.deletePost(db, id),
    saveDay: (d) => repo.saveDay(db, d),
    deleteDay: (id) => repo.deleteDay(db, id),
    saveQueue: (ops) => repo.saveQueue(db, ops),
    saveState: (key, value) => repo.saveState(db, key, value),
    replaceAll: (data) => repo.replaceAll(db, data),
  };
}
