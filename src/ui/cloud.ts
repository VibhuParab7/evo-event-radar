"use client";
// Your private database, as seen from your phone or your Mac. Nothing here works until you have signed in.
import { createClient, isAuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";
import type { Feed } from "../lib/types.ts"; import { read, write } from "./db.ts"; import { type Bundle, type Control, get, type Rec, set, take } from "./store.ts";
let c: SupabaseClient | null = null;
const db = () => (c ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_KEY!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit", storageKey: "evo-login" } }));
const iso = (s: string) => new Date(s).toISOString();
/** Who is signed in here. With a poor signal this says "can't tell", not "signed out". */
async function who() { const { data, error } = await db().auth.getSession(); if (!data.session && error && isAuthRetryableFetchError(error)) throw new Error("offline"); return data.session; }
export async function token(): Promise<string | null> { return (await who())?.access_token ?? null; }

type Seen = { feed?: string; control?: string; mine?: string; who?: string };
/** Fetches only what has changed since last time. */
export async function pull(): Promise<Bundle | "signin"> {
  const me = await who(); if (!me) return "signin"; set({ email: me.user.email ?? null }); const old = (await read<Seen>("cloud")) ?? {}, had: Seen = old.who === me.user.id ? old : {}, next: Seen = { ...had, who: me.user.id };
  const { data: list, error } = await db().from("feed").select("key,updated").in("key", ["feed", "control"]); if (error) throw new Error(error.message);
  const fetchOne = async <T,>(key: "feed" | "control", here: boolean): Promise<T | null> => { const r = list.find((x) => x.key === key); if (!r || (here && had[key] === r.updated)) return null; const { data, error: e } = await db().from("feed").select("data,updated").eq("key", key).single(); if (e) throw new Error(e.message); next[key] = data.updated; return data.data as T; };
  const [feed, control] = await Promise.all([fetchOne<Feed>("feed", !!get().feed), fetchOne<Control>("control", !!get().control)]);
  for (;;) { const { data, error: e } = await db().from("mine").select("kind,id,data,updated,gone,seen").gt("seen", next.mine ?? "2020-01-01").order("seen").limit(500); if (e) throw new Error(e.message); if (!data.length) break; await take(data.map((r) => ({ kind: r.kind, id: r.id, data: r.data ?? {}, updated: iso(r.updated), ...(r.gone ? { gone: true } : {}) }) as Rec)); next.mine = data.at(-1)!.seen; if (data.length < 500) break; }
  await write("cloud", next); return { feed: feed ?? get().feed, control: control ?? get().control, me: null };
}
/** Sends your changes up. What you delete is wiped there too, not just hidden. */
export async function push(rows: Rec[]): Promise<boolean> { const me = await who(); if (!me) return false; for (let i = 0; i < rows.length; i += 40) { const { error } = await db().from("mine").upsert(rows.slice(i, i + 40).map((r) => ({ user_id: me.user.id, kind: r.kind, id: r.id, data: r.gone ? null : r.data, updated: r.updated, gone: !!r.gone })), { onConflict: "user_id,kind,id" }); if (error) return false; } return true; }

/** The one-time code can come from another signed-in device or from `npm run code` on your Mac. */
export async function enter(email: string, code: string): Promise<true | "wrong" | "wait" | "offline"> {
  let last: { status?: number; message: string } | null = null; for (const type of ["email", "magiclink"] as const) { const { data, error } = await db().auth.verifyOtp({ email: email.trim().toLowerCase(), token: code, type }); if (data.session) return true; last = error; if (error && isAuthRetryableFetchError(error)) return "offline"; if (error?.status === 429) return "wait"; } void last; return "wrong";
}
/** The backup: a link by email. It never says whether the address is the right one. */
export async function mail(email: string): Promise<"sent" | "wait" | "offline"> { const { error } = await db().auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/` } }); return !error ? "sent" : isAuthRetryableFetchError(error) ? "offline" : error.status === 429 ? "wait" : "sent"; }
export async function signOut() { await db().auth.signOut({ scope: "local" }).catch(() => {}); }
