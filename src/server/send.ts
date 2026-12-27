// Sends alerts to your devices. Each message is locked so that only your device can open it; Apple and Google just carry it.
import type { SupabaseClient } from "@supabase/supabase-js"; import * as webpush from "web-push"; import type { Alert } from "../lib/alerts.ts"; import { publicUrl } from "./safe.ts";
type Device = { endpoint?: string; keys?: { p256dh: string; auth: string }; device?: string };
const site = () => `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.SITE_URL?.replace(/^https:\/\//, "") ?? "localhost"}`;
/** Sends each alert to every device. Devices that have gone away are forgotten. Returns how many messages were accepted. */
export async function send(db: SupabaseClient, id: string, list: Alert[], hours = 12): Promise<{ sent: number; devices: number }> {
  const pub = process.env.NEXT_PUBLIC_PUSH_KEY, key = process.env.PUSH_PRIVATE_KEY; if (!pub || !key) return { sent: 0, devices: 0 };
  const { data } = await db.from("mine").select("id,data").eq("user_id", id).eq("kind", "push").eq("gone", false), devices = (data ?? []) as { id: string; data: Device }[]; let sent = 0;
  await Promise.all(devices.map(async (d) => {
    const { endpoint, keys } = d.data ?? {}; if (!endpoint || !keys || !endpoint.startsWith("https://") || !(await publicUrl(endpoint))) return;
    for (const a of list) try { await webpush.sendNotification({ endpoint, keys }, JSON.stringify({ id: a.id, title: a.title, body: a.body, url: a.url }), { TTL: hours * 3600, urgency: "high", vapidDetails: { subject: site(), publicKey: pub, privateKey: key }, timeout: 10000 }); sent++; }
    catch (e) { if ([404, 410].includes((e as { statusCode?: number }).statusCode ?? 0)) { await db.from("mine").update({ gone: true, data: null, updated: new Date().toISOString() }).eq("user_id", id).eq("kind", "push").eq("id", d.id); break; } }
  })); return { sent, devices: devices.length };
}
