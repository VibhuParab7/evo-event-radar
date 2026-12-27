// The server's own way into the private database. The secret key is read here and never leaves the server.
import { createClient, type SupabaseClient } from "@supabase/supabase-js"; import { timingSafeEqual } from "node:crypto";
let c: SupabaseClient | null = null;
export const admin = (): SupabaseClient | null => { const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY; return url && key ? (c ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })) : null; };
export const ownerId = async (db: SupabaseClient): Promise<string | null> => (await db.from("owner").select("user_id").maybeSingle()).data?.user_id ?? null;
/** Compares without giving away, through timing, how much of a guess was right. */
export const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
export const nothing = () => Response.json({ error: "not here" }, { status: 404, headers: { "Cache-Control": "no-store" } });
