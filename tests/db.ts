// A real Postgres in memory, with the few pieces Supabase adds, so the database rules are tested exactly as written.
import { readFileSync } from "node:fs"; import { PGlite } from "@electric-sql/pglite";
const sql = (n: string) => readFileSync(new URL(`../supabase/migrations/${n}`, import.meta.url), "utf8");
export const ME = "11111111-1111-4111-8111-111111111111", STRANGER = "22222222-2222-4222-8222-222222222222";
export async function database() {
  const db = new PGlite(); await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create schema auth; create schema extensions; create schema vault; create schema cron; create schema net; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;
    create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text); create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
    create function vault.create_secret(s text, n text) returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, s) returning id $$; create function vault.update_secret(k uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = k $$;
    create table cron.job (jobname text primary key, schedule text, command text); create table cron.job_run_details (end_time timestamptz); create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job values (n, s, c) on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning 1::bigint $$;
    create table net.calls (url text, body jsonb, headers jsonb); create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint language sql as $$ insert into net.calls values (url, body, headers) returning 1::bigint $$;
    insert into auth.users values ('${ME}', 'me@example.org'), ('${STRANGER}', 'stranger@example.org');`);
  const tables = sql("20261226000100_tables.sql"), clock = sql("20261226000200_clock.sql").replace(/^create extension.*$/gm, ""); await db.exec(tables); await db.exec(clock); await db.exec(tables); await db.exec(clock); return db;
}
/** Runs something the way Supabase would for a visitor: signed out, signed in as someone, or the server's own key. */
export async function as<T>(db: PGlite, who: string | null | "server", run: (q: (sql: string, p?: unknown[]) => Promise<T[]>) => Promise<unknown>) {
  return db.transaction(async (t) => { await t.query("select set_config('request.jwt.claims', $1, true)", [who && who !== "server" ? JSON.stringify({ sub: who, role: "authenticated" }) : ""]); await t.exec(`set local role ${who === "server" ? "service_role" : who ? "authenticated" : "anon"}`); return run(async (s, p) => (await t.query<T>(s, p)).rows); });
}
