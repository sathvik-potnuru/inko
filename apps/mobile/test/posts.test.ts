import { expect, it, vi } from "vitest";
import type { Post } from "../src/lib/types";

vi.mock("../src/lib/photos", () => ({ photoUri: (p: string) => p }));
const { deletePost, PostRefused, savePost } = await import("../src/lib/posts");

/** A bucket and a table that remember what they were given. */
function cloud(error: object | null = null) {
  const files = new Set<string>();
  const rows = new Map<string, any>();
  const db: any = {
    from: () => ({
      upsert: async (row: any) => (error ? { error } : (rows.set(row.workout_id, row), { error: null })),
      delete: () => ({ eq: async (_: string, id: string) => (error ? { error } : (rows.delete(id), { error: null })) }),
    }),
    storage: {
      from: () => ({
        upload: async (name: string) => (error ? { error } : (files.add(name), { error: null })),
        list: async (folder: string) => ({ data: [...files].filter((f) => f.startsWith(`${folder}/`)).map((f) => ({ name: f.split("/").at(-1) })), error: null }),
        remove: async (names: string[]) => (names.forEach((n) => files.delete(n)), { error: null }),
      }),
    },
  };
  return { db, files, rows };
}
const post = (id: string, photos: number): Post => ({ id, workoutId: "w", caption: "Strong", createdAt: "2026-12-28T10:00:00Z", photos: Array.from({ length: photos }, () => "data:image/jpeg;base64,AAAA") });

it("uploads a post, and posting again replaces its photos", async () => {
  const { db, files, rows } = cloud();
  await savePost(db, "me", post("a", 2));
  expect([...files]).toEqual(["me/w/a-0.jpg", "me/w/a-1.jpg"]);
  await savePost(db, "me", post("b", 1));
  expect([...files]).toEqual(["me/w/b-0.jpg"]);
  expect(rows.get("w")).toMatchObject({ caption: "Strong", photos: ["me/w/b-0.jpg"] });
  await deletePost(db, "me", "w");
  expect([files.size, rows.size]).toEqual([0, 0]);
});

it("gives up on what Supabase refuses, and tries again after a lost connection", async () => {
  await expect(savePost(cloud({ message: "Bucket not found" }).db, "me", post("a", 1))).rejects.toBeInstanceOf(PostRefused);
  await expect(savePost(cloud({ message: "Too large", statusCode: "413" }).db, "me", post("a", 1))).rejects.toBeInstanceOf(PostRefused);
  await expect(savePost(cloud({ message: "Failed to fetch" }).db, "me", post("a", 1))).rejects.not.toBeInstanceOf(PostRefused);
});

it("has nothing to delete while posts aren't set up", async () => {
  await deletePost(cloud({ message: "no table", code: "PGRST205" }).db, "me", "w");
});

it("sends who it's for, and never shows it to more people when Supabase can't limit it", async () => {
  const { db, rows } = cloud();
  await savePost(db, "me", { ...post("a", 0), audience: { spaces: ["family"], people: [] } });
  expect(rows.get("w")).toMatchObject({ spaces: ["family"], people: null });

  // A project without the new SQL file.
  const sent: any[] = [];
  const old: any = { ...cloud().db, from: () => ({ upsert: async (row: any) => ("spaces" in row ? { error: { message: "no column", code: "PGRST204" } } : (sent.push(row), { error: null })) }) };
  await expect(savePost(old, "me", { ...post("a", 0), audience: { spaces: ["family"], people: [] } })).rejects.toBeInstanceOf(PostRefused);
  expect(sent).toEqual([]);
  await savePost(old, "me", post("a", 0));
  expect(sent).toHaveLength(1);
});
