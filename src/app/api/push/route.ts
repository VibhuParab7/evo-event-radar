import { admin, nothing, ownerId } from "../../../server/db.ts"; import { owner } from "../../../server/owner.ts"; import { send } from "../../../server/send.ts";
export const dynamic = "force-dynamic"; export const maxDuration = 30;
/** The "Send a test" button in Settings. */
export async function POST(r: Request) {
  const db = admin(); if (!db || !(await owner(r))) return nothing(); const id = await ownerId(db); if (!id) return nothing();
  return Response.json(await send(db, id, [{ id: "sample", kind: "drop", title: "EVO can reach you", body: "Reminders and the Sunday Drop will look like this.", url: "/settings" }], 1), { headers: { "Cache-Control": "no-store" } });
}
