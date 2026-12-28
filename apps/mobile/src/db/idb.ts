/**
 * The website's database: IndexedDB, which is built into every browser and, unlike
 * SQLite there, can be open in several tabs.
 *
 * Whole workouts, routines, posts and days are saved as they are in the store, one
 * record each. Every save also counts up `rev`. A tab that finds a higher number
 * than it knows has old data and reads again (persist.ts).
 */
import { newId } from "../lib/id";
import type { DayLog, Post, Profile, Routine, SyncOp, Workout } from "../lib/types";
import { stateOf, type Loaded } from "./repo";
import type { AppStorage, Saves } from "./storage";

const LISTS = ["workouts", "routines", "posts", "days", "queue"] as const;
type List = (typeof LISTS)[number];
/** `state` is the same as SQLite's app_state. `meta` is about the database itself. */
const STORES = [...LISTS, "state", "meta"] as const;

interface QueueRow {
  op: SyncOp;
  position: number;
  /** New each time a thing is queued. Tells an entry from a later one for the same thing. */
  stamp: string;
}

/** What was moved here from SQLite, or is written by `replaceAll`. */
type Contents = Omit<Loaded, "state"> & { state: Record<string, string | null> };

export interface BrowserStorage extends AppStorage {
  /** Replaces everything. */
  fill(data: Contents): Promise<void>;
  getMeta<T>(key: string): Promise<T | undefined>;
  setMeta(key: string, value: unknown): Promise<void>;
  close(): void;
}

const opKey = (op: SyncOp) => (op.kind === "profile" ? "profile" : `${op.kind}:${op.id}`);

function connect(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      for (const store of STORES) request.result.createObjectStore(store);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("The browser's storage couldn't be opened."));
    request.onblocked = () => reject(new Error("Inko was updated. Close its other tabs, then reload this one."));
  });
}

export async function openIdb(name = "inko"): Promise<BrowserStorage> {
  let connection: IDBDatabase | null = null;
  /** The highest `rev` whose data this tab has. */
  let known = 0;
  /** Whose data this tab holds. `undefined` until it's read, and for data that was never swapped. */
  let mine: { person: string | undefined } | null = null;
  const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(name);
  let onChange = () => {};
  if (channel) channel.onmessage = () => onChange();

  const connected = async () => {
    if (connection) return connection;
    const db = await connect(name);
    db.onclose = () => (connection = null); // Some browsers close it by themselves. The next use opens it again.
    db.onversionchange = () => {
      // A newer Inko in another tab has to change the database.
      db.close();
      connection = null;
    };
    return (connection = db);
  };

  /** Runs `work` in one transaction: all of it is saved, or nothing. */
  async function run<T>(mode: IDBTransactionMode, work: (tx: IDBTransaction) => T): Promise<T> {
    const begin = async () => (await connected()).transaction(STORES, mode);
    let tx: IDBTransaction;
    try {
      tx = await begin();
    } catch {
      connection = null;
      tx = await begin();
    }
    return new Promise<T>((resolve, reject) => {
      let result: T;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error ?? new Error("The browser didn't save it."));
      try {
        result = work(tx);
      } catch (e) {
        tx.onabort = () => reject(e);
        tx.abort();
      }
    });
  }

  /**
   * Saves something, counts `rev` up and tells the other tabs. Nothing is saved if
   * another tab signed in or logged out meanwhile: this tab still holds the last
   * person's data, and it must not end up in the next person's.
   *
   * @param next set when this save itself changes whose data it is
   */
  async function save(work: (tx: IDBTransaction) => void, next?: { person: string | undefined }): Promise<void> {
    let behind = false;
    let refused = false;
    await run("readwrite", (tx) => {
      const meta = tx.objectStore("meta");
      const owner = tx.objectStore("state").get("person");
      const read = meta.get("rev"); // Requests answer in order, so the owner is known by then.
      read.onsuccess = () => {
        if (!next && mine && owner.result !== mine.person) {
          refused = true;
          return;
        }
        const rev = (read.result as number | undefined) ?? 0;
        meta.put(rev + 1, "rev");
        behind = rev !== known;
        // Set here and not after the promise, so the next transaction already sees it.
        tx.addEventListener("complete", () => {
          if (!behind) known = rev + 1;
          if (next) mine = next;
        });
        work(tx);
      };
    });
    if (!refused) channel?.postMessage(null);
    if (behind || refused) onChange();
  }

  /** The entries this tab knows, so one that's unchanged stays the same object: sync.ts compares them. */
  const entries = new Map<string, { op: SyncOp; stamp: string }>();
  const stamps = new WeakMap<SyncOp, string>();
  const enqueue = (tx: IDBTransaction, op: SyncOp, position: number) => {
    const stamp = newId();
    stamps.set(op, stamp);
    entries.set(opKey(op), { op, stamp });
    tx.objectStore("queue").put({ op, position, stamp } satisfies QueueRow, opKey(op));
  };

  const fillIn = (tx: IDBTransaction, data: Contents) => {
    for (const list of LISTS) tx.objectStore(list).clear();
    for (const w of data.active ? [...data.workouts, data.active] : data.workouts) tx.objectStore("workouts").put(w, w.id);
    data.routines.forEach((routine, position) => tx.objectStore("routines").put({ routine, position }, routine.id));
    for (const p of data.posts) tx.objectStore("posts").put(p, p.id);
    for (const d of data.days) tx.objectStore("days").put(d, d.id);
    data.syncQueue.forEach((op, i) => enqueue(tx, op, i));
    if (data.profile) tx.objectStore("meta").put(data.profile, "profile");
    else tx.objectStore("meta").delete("profile");
    for (const [key, value] of Object.entries(data.state)) {
      if (value === null) tx.objectStore("state").delete(key);
      else tx.objectStore("state").put(value, key);
    }
  };

  const savesWith = (save: (work: (tx: IDBTransaction) => void) => Promise<void>): Saves => {
    const put = (list: List | "state", key: string, value: unknown) => save((tx) => void tx.objectStore(list).put(value, key));
    const remove = (list: List | "state", key: string) => save((tx) => void tx.objectStore(list).delete(key));
    return {
      saveProfile: (p) => save((tx) => void tx.objectStore("meta").put(p, "profile")),
      saveRoutine: (routine, position) => put("routines", routine.id, { routine, position }),
      deleteRoutine: (id) => remove("routines", id),
      saveWorkout: (w) =>
        save((tx) => {
          const workouts = tx.objectStore("workouts");
          if (w.endedAt !== null) return void workouts.put(w, w.id);
          // A set typed here just before the other tab finished the workout must not open it again.
          const saved = workouts.get(w.id) as IDBRequest<Workout | undefined>;
          saved.onsuccess = () => {
            if (!saved.result?.endedAt) workouts.put(w, w.id);
          };
        }),
      deleteWorkout: (id) => remove("workouts", id),
      savePost: (p) => put("posts", p.id, p),
      deletePost: (id) => remove("posts", id),
      saveDay: (d) => put("days", d.id, d),
      deleteDay: (id) => remove("days", id),
      saveQueue: (ops, before) =>
        save((tx) => {
          const queue = tx.objectStore("queue");
          const now = Date.now();
          ops.forEach((op, i) => {
            if (!before.includes(op)) enqueue(tx, op, now + i / 1000);
          });
          for (const op of before) {
            if (ops.includes(op)) continue;
            // Another tab may have queued the same thing again since. That newer entry has to stay.
            const saved = queue.get(opKey(op)) as IDBRequest<QueueRow | undefined>;
            saved.onsuccess = () => {
              if (saved.result && saved.result.stamp === stamps.get(op)) queue.delete(opKey(op));
            };
          }
        }),
      saveState: (key, value) => (value === null ? remove("state", key) : put("state", key, value)),
    };
  };

  await connected();
  return {
    async loadAll() {
      const read = await run("readonly", (tx) => {
        const all = <T>(store: string) => tx.objectStore(store).getAll() as IDBRequest<T[]>;
        const rev = tx.objectStore("meta").get("rev");
        rev.onsuccess = () => (known = (rev.result as number | undefined) ?? 0);
        return {
          workouts: all<Workout>("workouts"),
          routines: all<{ routine: Routine; position: number }>("routines"),
          posts: all<Post>("posts"),
          days: all<DayLog>("days"),
          queue: all<QueueRow>("queue"),
          stateKeys: tx.objectStore("state").getAllKeys(),
          state: all<string>("state"),
          profile: tx.objectStore("meta").get("profile") as IDBRequest<Profile | undefined>,
        };
      });
      const state = Object.fromEntries(read.stateKeys.result.map((key, i) => [String(key), read.state.result[i]!]));
      mine ??= { person: state.person };
      const workouts = read.workouts.result.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      return {
        profile: read.profile.result ?? null,
        routines: read.routines.result
          .sort((a, b) => a.position - b.position || a.routine.createdAt.localeCompare(b.routine.createdAt))
          .map((r) => r.routine),
        workouts: workouts.filter((w) => w.endedAt !== null),
        active: workouts.find((w) => w.endedAt === null) ?? null,
        posts: read.posts.result.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        days: read.days.result.sort((a, b) => b.id.localeCompare(a.id)),
        syncQueue: read.queue.result
          .sort((a, b) => a.position - b.position)
          .map(({ op, stamp }) => {
            const mine = entries.get(opKey(op));
            if (mine?.stamp === stamp) return mine.op;
            stamps.set(op, stamp);
            entries.set(opKey(op), { op, stamp });
            return op;
          }),
        state,
      };
    },
    ...savesWith(save),
    // Each task only starts its requests, all in this one transaction.
    together: (tasks) =>
      save((tx) => {
        const saves = savesWith(async (work) => work(tx));
        for (const task of tasks) task(saves);
      }),
    replaceAll: (data, person) => save((tx) => fillIn(tx, { ...data, state: { ...stateOf(data), person } }), { person }),
    fill: (data) => save((tx) => fillIn(tx, data)),
    getMeta: async <T,>(key: string) => (await run("readonly", (tx) => tx.objectStore("meta").get(key))).result as T | undefined,
    setMeta: (key, value) => run("readwrite", (tx) => void tx.objectStore("meta").put(value, key)),
    tabs: {
      changed: async () => ((await run("readonly", (tx) => tx.objectStore("meta").get("rev"))).result ?? 0) !== known,
      listen: (callback) => void (onChange = callback),
    },
    close() {
      channel?.close();
      connection?.close();
      connection = null;
    },
  };
}
