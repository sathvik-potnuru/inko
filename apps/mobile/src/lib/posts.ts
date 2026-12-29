/**
 * Posts in Supabase: the photos and words of a workout, for the people in the
 * spaces it's for. The rules are in `..._posts.sql` and `..._post_audience.sql`.
 *
 * Photos are read with the person's own login and never through a link, so
 * there's no address that could be passed on.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { photoUri } from "./photos";
import type { Post } from "./types";

const BUCKET = "posts";
export interface SharedPost {
  caption: string;
  /** Names in the bucket. `loadPhoto` opens one. */
  photos: string[];
}

/** Supabase answered, but won't take this post. Trying the same again won't help. */
export class PostRefused extends Error {}

interface Problem {
  message: string;
  code?: string;
  status?: number;
  statusCode?: string;
}

/** The project's SQL for posts hasn't been run yet. */
const notSetUp = (e: Problem) => ["PGRST205", "PGRST202", "42P01"].includes(e.code ?? "") || /bucket not found/i.test(e.message);

function check(error: Problem | null): void {
  if (!error) return;
  if (notSetUp(error)) throw new PostRefused("Posts aren't set up on this Supabase project yet.");
  const status = Number(error.statusCode ?? error.status ?? 0);
  // 42501: a rule said no. 22 and 23: data it won't accept. 401, 408 and 429 can go well later.
  const refused = /^(42501|2[23])/.test(error.code ?? "") || (status >= 400 && status < 500 && ![401, 408, 429].includes(status));
  throw refused ? new PostRefused(error.message) : new Error(error.message);
}

/** The project doesn't have `..._post_audience.sql` yet. */
const noAudience = (e: Problem | null) => ["PGRST204", "42703"].includes(e?.code ?? "");

/** Whether a post can be for some people only. True when we can't tell: it waits then, and is never shown to more people. */
export async function postsCanChoose(db: SupabaseClient): Promise<boolean> {
  const { error } = await db.from("posts").select("spaces,people").limit(1);
  return !noAudience(error);
}

/** Deletes a workout's photos, except the ones to keep. */
async function clearPhotos(db: SupabaseClient, folder: string, keep: readonly string[] = []): Promise<void> {
  const { data, error } = await db.storage.from(BUCKET).list(folder);
  if (error && notSetUp(error)) return;
  check(error);
  const old = (data ?? []).map((f) => `${folder}/${f.name}`).filter((name) => !keep.includes(name));
  if (old.length) check((await db.storage.from(BUCKET).remove(old)).error);
}

/** Uploads a post, or replaces the one its workout had. The workout has to be there first. */
export async function savePost(db: SupabaseClient, userId: string, post: Post): Promise<void> {
  const folder = `${userId}/${post.workoutId}`;
  const names = post.photos.map((_, i) => `${folder}/${post.id}-${i}.jpg`);
  for (const [i, saved] of post.photos.entries()) {
    const picture = await (await fetch(photoUri(saved))).arrayBuffer();
    check((await db.storage.from(BUCKET).upload(names[i]!, picture, { contentType: "image/jpeg", upsert: true })).error);
  }
  const row = { workout_id: post.workoutId, caption: post.caption, photos: names, created_at: post.createdAt };
  const list = (ids?: string[]) => (ids?.length ? ids : null);
  let { error } = await db.from("posts").upsert({ ...row, spaces: list(post.audience?.spaces), people: list(post.audience?.people) });
  if (noAudience(error)) {
    // Without the columns everyone in the spaces would see it, so only a post for everyone may go.
    if (post.audience) throw new PostRefused("Choosing who sees a post isn't set up on this Supabase project yet.");
    ({ error } = await db.from("posts").upsert(row));
  }
  check(error);
  await clearPhotos(db, folder, names);
}

/** Deletes a workout's post and its photos. Fine if there is none. */
export async function deletePost(db: SupabaseClient, userId: string, workoutId: string): Promise<void> {
  const { error } = await db.from("posts").delete().eq("workout_id", workoutId);
  if (error && notSetUp(error)) return;
  check(error);
  await clearPhotos(db, `${userId}/${workoutId}`);
}

/** Deletes every photo of this person. The posts themselves go with their workouts. */
export async function deleteAllPhotos(db: SupabaseClient, userId: string): Promise<void> {
  // A page has 100 folders. What was deleted is gone from the next one.
  for (let page = 0; page < 100; page++) {
    const { data, error } = await db.storage.from(BUCKET).list(userId, { limit: 100 });
    if (error && notSetUp(error)) return;
    check(error);
    if (!data?.length) return;
    for (const folder of data) await clearPhotos(db, `${userId}/${folder.name}`);
  }
}

/** The posts of these workouts, by workout. Empty if they can't be loaded: the workouts are still worth showing. */
export async function loadPosts(db: SupabaseClient, workoutIds: string[]): Promise<Map<string, SharedPost>> {
  if (workoutIds.length === 0) return new Map();
  const { data } = await db.rpc("space_posts", { p_workouts: workoutIds });
  return new Map(((data ?? []) as (SharedPost & { workout_id: string })[]).map((p) => [p.workout_id, { caption: p.caption, photos: p.photos }]));
}

const opened = new Map<string, Promise<string>>();

/** Forgets the photos seen, when the person changes. */
export const forgetPhotos = () => opened.clear();

/** @returns the photo as a data address, which works in a browser and on a phone */
export function loadPhoto(db: SupabaseClient, name: string): Promise<string> {
  let photo = opened.get(name);
  if (!photo) {
    photo = (async () => {
      const { data, error } = await db.storage.from(BUCKET).download(name);
      if (error) throw error;
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error("Couldn't open the photo"));
        reader.readAsDataURL(data);
      });
    })();
    opened.set(name, photo);
    // A failed one can be tried again.
    photo.catch(() => opened.delete(name));
  }
  return photo;
}
