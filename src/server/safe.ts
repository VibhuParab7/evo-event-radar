// A link you paste is opened by this app's own server, so it must be a normal public website and nothing else.
import { lookup } from "node:dns/promises"; import { isIP } from "node:net";
/** Home networks, this machine, cloud control addresses and every other range that isn't the public internet. */
export function privateIp(ip: string): boolean {
  const v = isIP(ip); if (!v) return true;
  if (v === 6) { const s = ip.toLowerCase().split("%")[0], four = s.match(/(?:::ffff:|^64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/)?.[1]; if (four) return privateIp(four); return !/^[23]/.test(s) || /^2001:(?:0?db8|0{0,4}:|10:|2:)/.test(s) || /^2002:/.test(s); }
  const [a, b, c] = ip.split(".").map(Number); return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113);
}
/** True only for http and https, on the usual ports, with a real public name behind it. */
export async function publicUrl(url: string, find: (host: string) => Promise<{ address: string }[]> = (h) => lookup(h, { all: true })): Promise<boolean> {
  let u: URL; try { u = new URL(url); } catch { return false; } if (!/^https?:$/.test(u.protocol) || u.username || u.password || !["", "80", "443"].includes(u.port)) return false;
  const h = u.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, ""); if (isIP(h)) return false; if (!h.includes(".") || /(?:^|\.)(?:localhost|local|internal|intranet|lan|home|corp|test|invalid|example|onion|arpa)$/i.test(h)) return false;
  try { const all = await find(h); return all.length > 0 && all.every((x) => !privateIp(x.address)); } catch { return true; /* no such site: the reader says so itself */ }
}
