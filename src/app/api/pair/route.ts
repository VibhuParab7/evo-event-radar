import { admin, nothing } from "../../../server/db.ts"; import { owner } from "../../../server/owner.ts";
export const dynamic = "force-dynamic";
/** A device that is signed in can make a one-time code for your next device. No email is sent. */
export async function POST(r: Request) {
  const db = admin(), email = process.env.OWNER_EMAIL?.trim(); if (!db || !email || !(await owner(r))) return nothing();
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email }), code = data?.properties?.email_otp; if (error || !code) return Response.json({ error: "no code" }, { status: 502 });
  return Response.json({ code, email }, { headers: { "Cache-Control": "no-store" } });
}
