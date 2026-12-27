import { admin, nothing, ownerId, same } from "../../../server/db.ts"; import { send } from "../../../server/send.ts"; import { tick } from "../../../server/tick.ts";
export const dynamic = "force-dynamic"; export const maxDuration = 30;
/** Your database's clock knocks here every 15 minutes with its pass phrase. Everyone else gets "not here". */
export async function POST(r: Request) {
  const pass = process.env.SCAN_SECRET, db = admin(); if (!pass || pass.length < 24 || !db || !same(r.headers.get("authorization") ?? "", `Bearer ${pass}`)) return nothing();
  const id = await ownerId(db); if (!id) return Response.json({ due: 0, sent: 0, why: "no owner yet" }); return Response.json(await tick(db, id, new Date(), (l) => send(db, id, l)), { headers: { "Cache-Control": "no-store" } });
}
