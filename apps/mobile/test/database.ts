/** A real Postgres inside the test, with the project's own migrations and people who can sign in. */
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const FOLDER = join(__dirname, "../../../supabase/migrations");

export async function testDatabase() {
  const db = new PGlite();
  // What Supabase brings along. It also gives the app's roles access to every new table and function.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text, encrypted_password text);
    create table auth.identities (user_id uuid not null references auth.users(id) on delete cascade, provider text not null);
    create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade);
    -- Supabase Auth writes to its own tables as this role, which can't reach ours.
    create role supabase_auth_admin;
    grant usage on schema auth to supabase_auth_admin;
    grant all on all tables in schema auth to supabase_auth_admin;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text not null, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text not null);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;
    grant usage on schema storage to anon, authenticated;
    grant all on storage.objects to anon, authenticated;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  for (const file of readdirSync(FOLDER).sort()) await db.exec(readFileSync(join(FOLDER, file), "utf8"));

  /** Runs one query the way the app would: as a signed-in person, or as nobody. */
  const as = <T = Record<string, unknown>>(userId: string | null, sql: string, params: unknown[] = []): Promise<T[]> =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
      await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
      return (await tx.query<T>(sql, params)).rows;
    });

  /** Calls a function like Supabase's `rpc` does. */
  const rpc = async <T = any>(userId: string | null, name: string, args: Record<string, unknown> = {}): Promise<T> => {
    const keys = Object.keys(args);
    const values = keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
    const rows = await as<{ r: T }>(userId, `select ${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, values);
    return rows[0]!.r;
  };
  const addPerson = async (id: string, name: string) => {
    await db.query("insert into auth.users values ($1)", [id]);
    await as(id, "insert into profiles (id, display_name) values ($1, $2)", [id, name]);
  };
  return { db, as, rpc, addPerson };
}
