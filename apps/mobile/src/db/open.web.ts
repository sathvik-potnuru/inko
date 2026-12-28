/**
 * Opens the website's database: IndexedDB. The first time, it moves over what this
 * browser saved in SQLite, which the website used until 28 Dec 2026.
 *
 * SQLite is only loaded for that move, so everyone else never downloads it. The old
 * file stays as a spare until the person logs out or signs in as someone else.
 */
import { openIdb, type BrowserStorage } from "./idb";
import type { Loaded } from "./repo";
import type { AppStorage } from "./storage";

/** Where expo-sqlite keeps its files in a browser (its AccessHandlePoolVFS). */
const OLD_FOLDER = "expo-sqlite";

/** Whether this browser has a SQLite database. "unknown" if it doesn't let us look. */
async function oldData(): Promise<"yes" | "no" | "unknown"> {
  if (!navigator.storage?.getDirectory) return "no"; // SQLite needed this too.
  try {
    await (await navigator.storage.getDirectory()).getDirectoryHandle(OLD_FOLDER);
    return "yes";
  } catch (e) {
    return (e as DOMException).name === "NotFoundError" ? "no" : "unknown";
  }
}

async function readSqlite(): Promise<Loaded> {
  const [{ openDatabaseAsync }, repo] = await Promise.all([import("expo-sqlite"), import("./repo")]);
  try {
    const db = await openDatabaseAsync("inko.db");
    try {
      await repo.migrate(db);
      return await repo.loadAll(db);
    } finally {
      await db.closeAsync();
    }
  } catch (e) {
    // Only one tab can have the old file. Starting empty here would look like everything was lost.
    if (/access handle/i.test(String(e))) throw new Error("Inko was updated. Close its other tabs, then reload this one.");
    throw e;
  }
}

/** The same data gives the same text, in whatever order the two databases return it. */
function fingerprint(d: Loaded): string {
  const byId = <T extends { id: string }>(list: T[]) => [...list].sort((a, b) => (a.id < b.id ? -1 : 1));
  const ops = d.syncQueue.map((op) => (op.kind === "profile" ? op.kind : `${op.kind}:${op.id}`));
  const state = Object.entries(d.state).sort(([a], [b]) => (a < b ? -1 : 1));
  // Not the routines: their order is the person's.
  return JSON.stringify([d.profile, d.routines, byId(d.workouts), d.active, byId(d.posts), byId(d.days), ops, state]);
}

/**
 * Copies SQLite's data, reads the copy back and compares it. Only then is it marked
 * as moved, so a page closed halfway starts over from the untouched original.
 */
export async function moveFromSqlite(storage: BrowserStorage, read: () => Promise<Loaded>): Promise<void> {
  const old = await read();
  await storage.fill(old);
  if (fingerprint(await storage.loadAll()) !== fingerprint(old)) throw new Error("Your data couldn't be moved to the new storage. Nothing is lost: reload to try again.");
  await storage.setMeta("moved", true);
}

/** Deletes the spare. It can fail while SQLite is still loaded in a tab, so the next start tries again. */
async function deleteOldFile(storage: BrowserStorage): Promise<void> {
  try {
    await (await navigator.storage.getDirectory()).removeEntry(OLD_FOLDER, { recursive: true });
  } catch (e) {
    if ((e as DOMException).name !== "NotFoundError") return;
  }
  await storage.setMeta("deleteOld", false);
}

export async function openStorage(): Promise<AppStorage> {
  const storage = await openIdb();
  if (!(await storage.getMeta("moved"))) {
    const old = await oldData();
    if (old === "yes") await moveFromSqlite(storage, readSqlite);
    else if (old === "no") await storage.setMeta("moved", true);
  }
  if (await storage.getMeta("deleteOld")) await deleteOldFile(storage);
  return {
    ...storage,
    async replaceAll(data, person) {
      await storage.replaceAll(data, person);
      // This browser may be used by someone else next, so the last person's spare has to go.
      await storage.setMeta("deleteOld", true);
      await deleteOldFile(storage);
    },
  };
}
