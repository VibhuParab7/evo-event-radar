// Decides whether a request comes from you. On your Mac that means this Mac. Online it means your signed-in session, checked with the database every time.
import { createClient } from "@supabase/supabase-js"; import { mine } from "./local.ts";
export async function owner(r: Request): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_KEY, email = process.env.OWNER_EMAIL?.trim().toLowerCase(); if (!url) return mine(r);
  const token = r.headers.get("authorization")?.match(/^Bearer ([\w.-]+)$/)?.[1]; if (!token || !key || !email) return false;
  const { data } = await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth.getUser(token); return data.user?.email?.toLowerCase() === email && !!data.user?.email_confirmed_at;
}
