import { type Choices, NONE, tidy } from "../../../lib/choices.ts"; import { file, mine, save } from "../../../server/local.ts";
export const dynamic = "force-dynamic";
/** On your Mac, what you change in Settings and the Control room is written to data/choices.json, where the scan picks it up. */
export async function POST(r: Request) {
  if (!mine(r) || !r.headers.get("content-type")?.includes("json")) return Response.json({ error: "not here" }, { status: 404 });
  const got = (await r.json().catch(() => null)) as Partial<Choices> | null; if (!got || typeof got !== "object") return Response.json({ error: "bad request" }, { status: 400 });
  const now = tidy(await file("choices.json", NONE)), next = tidy({ watch: { ...now.watch, ...(got.watch ?? {}) }, colleges: got.colleges ?? now.colleges }); await save("choices.json", next); return Response.json(next);
}
