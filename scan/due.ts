// GitHub's free timer often starts hours late and sometimes skips a turn, so the workflow asks for one many times a day.
// This decides at once whether a turn has any work: one full scan a night after 1 AM, and one short scan a day after 12:30 PM, both in Mumbai time.
import { readFileSync } from "node:fs"; import { type Run, whole } from "../src/lib/control.ts"; import { dayKey } from "../src/lib/time.ts";
/** After three failed turns in a day EVO waits for tomorrow, so a fault can't use up the free minutes. */
export const TRIES = 3;
export function due(now: Date, runs: Run[], failed = 0): "full" | "light" | "no" {
  const at = (t: string) => +new Date(`${dayKey(now)}T${t}:00+05:30`), ran = (t: string, ok: (r: Run) => boolean) => runs.some((r) => r.where === "GitHub" && r.by === "timer" && +new Date(r.at) >= at(t) && ok(r));
  if (+now < at("01:00") || failed >= TRIES) return "no"; if (!ran("01:00", whole)) return "full";
  return +now >= at("12:30") && !ran("12:30", (r) => r.kind === "light" || whole(r)) ? "light" : "no";
}
if (import.meta.main) {
  const asked = process.env.ASKED; let runs: Run[] = []; try { runs = JSON.parse(readFileSync(new URL("../data/runs.json", import.meta.url), "utf8")); } catch { /* a first run has no log yet */ }
  console.log(`kind=${asked === "full" || asked === "light" ? asked : due(new Date(), runs, Number(process.env.FAILED) || 0)}`);
}
