import { bundle, mine } from "../../../server/local.ts";
export const dynamic = "force-dynamic";
/** The whole list, for the copy of EVO that runs on your Mac. Anywhere else this address answers "not here". */
export async function GET(r: Request) {
  if (!mine(r)) return Response.json({ error: "not here" }, { status: 404 });
  return Response.json(await bundle(), { headers: { "Cache-Control": "no-store" } });
}
