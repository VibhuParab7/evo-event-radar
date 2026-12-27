// Reads facts out of ordinary writing with plain code: age rule, price, programme, what you get, what to bring, rules.
import type { Details, Event } from "../src/lib/types.ts";
import { clean, cut } from "./text.ts";

// ---- Age. Only a rule about ENTRY counts. "Drinks for 25+" says nothing about who can walk in.
const N = "(\\d{1,2})", UP = "(?:\\s*(?:\\+|plus\\b|(?:years?|yrs?)?\\s*(?:of age\\s*)?(?:and|&|or)\\s*(?:above|over|older|up)|(?:years?|yrs?)\\s*\\+))";
const AGE: [RegExp, (m: RegExpMatchArray) => number][] = [
  [/\b(?:entry (?:is )?(?:allowed|open|permitted)?\s*(?:for|to) all ages|open (?:for|to) all age(?:s| groups)|all ages (?:are )?(?:welcome|allowed)|no age (?:limit|bar|restriction)s?|(?:for|suitable for) all age(?:s| groups))\b/i, () => 0],
  [new RegExp(`\\b(?:entry|allowed|admission|admitted|open)\\b[^.\\n]{0,36}?\\b(?:ages?|aged)?\\s*${N}${UP}`, "i"), (m) => +m[1]],
  [new RegExp(`\\b(?:suitable|recommended|open|meant) (?:for|to) (?:ages?|members|guests|people)?\\s*(?:aged?\\s*)?${N}${UP}`, "i"), (m) => +m[1]],
  [new RegExp(`\\b(?:minimum|min\\.?|legal)\\s+(?:entry\\s+)?age\\b[^.\\n\\d]{0,24}${N}\\b`, "i"), (m) => +m[1]],
  [new RegExp(`\\bage\\s*(?:limit|restriction|criteria|requirement|group|bar)?\\s*(?:is|:|-|–)?\\s*${N}${UP}`, "i"), (m) => +m[1]],
  [new RegExp(`\\b(?:must be|should be|participants?|attendees?|guests?|students?|only for|strictly|exclusively)\\b[^.\\n\\d]{0,34}${N}${UP}`, "i"), (m) => +m[1]],
  [new RegExp(`\\b(?:above|over|at least)\\s+(?:the age of\\s+)?${N}\\s*(?:years?|yrs?)?\\b(?=[^.\\n]{0,30}(?:only|allowed|age|entry|can|participate|years|yrs|$))`, "i"), (m) => +m[1]],
  [new RegExp(`(?:^|[\\s(|•-])${N}\\s*\\+\\s*(?:(?:only|event|entry|venue|crowd|show|audience|years?|yrs?)\\b|\\)|\\||$)`, "im"), (m) => +m[1]],
  [new RegExp(`\\b${N}\\s*(?:years?|yrs?)?\\s*(?:and|&)\\s*above\\b`, "i"), (m) => +m[1]],
];
const DRINK = /\b(drinks?|alcohol|liquor|beer|wine|cocktails?|spirits|beverages?|booze|bar service|served to|serve)\b/i;
const FEE = /\b(tickets? (?:required|needed)|paid|charge|discount)\b/i, COUNT = /^\s*(?:%|(?:off|km|teams?|members?|cities|countries|events|brands|editions?|artists?|days|speakers|runners|participants)\b)/i;
/** "Exclusively for women 50+": a whole group is named, so the number is the rule even when it is high. */
const GROUP = /\b(?:women|ladies|men|people|adults|seniors|singles|citizens|parents)\s+(?:aged\s+|over\s+|above\s+)?([3-8]\d)\s*(?:\+|and (?:above|over)\b)/i;
export function readAge(text: string): { min: number | null; text: string | null } {
  const parts = text.split(/\n|(?<=[.!?])\s+/).map(clean).filter(Boolean); let best: { min: number; text: string } | null = null;
  for (const line of parts) {
    if (line.length > 400) continue; const group = line.match(GROUP); if (group) return { min: +group[1], text: cut(line, 110) };
    if (/\btickets?\s+(?:is |are )?(?:required|needed|mandatory|compulsory)\b/i.test(line) && !/\bentry\b/i.test(line)) continue;
    if (DRINK.test(line) && !/\b(entry|admission|enter|allowed inside|venue is)\b/i.test(line)) continue;
    for (const [re, val] of AGE) {
      const m = line.match(re); if (!m) continue; const v = val(m);
      if (v && !/\bage/i.test(m[0]) && (FEE.test(line.slice(Math.max(0, m.index! - 24), m.index!)) || COUNT.test(line.slice(m.index! + m[0].length)))) continue;
      if (v > 30 || (v > 0 && v < 3)) continue;
      const hit = { min: v, text: cut(line.replace(/^[-#\s]+/, ""), 110) };
      if (!best || (v !== 0 && v > best.min)) best = hit; break;
    }
  }
  return best ?? { min: null, text: null };
}

// ---- Price
const DEPOSIT = /\b(?:(?:booking|token|advance|initial|reservation|confirmation) (?:amount|payment|fee|money)|advance|deposit|pay (?:just|only)|by paying(?: just| only)?)\b[^₹]{0,24}$/i, ADVANCE = /^\s*(?:per (?:person|head)\s*)?(?:is (?:the|an?) |as (?:an? )?)?(?:non[- ]refundable |refundable )?(?:advance|deposit|token|booking amount|to (?:reserve|block|book))\b/i;
/** The bus, train or shared jeep that takes you there. Its fare isn't the price of the trek. */
const FARE = /\b(?:railway station|cheapest way to reach|how to reach|(?:bus|train|auto|rickshaw|taxi|cab|jeep|ferry|boat) (?:fare|ticket|charges?)|(?:share|shared|sharing) (?:auto|jeep|taxi|cab)|by (?:local )?(?:train|bus|rickshaw|auto))\b/i;
export function readPrice(text: string): { min: number | null; max: number | null; note?: string; /** "₹499 onwards" */ from?: boolean } {
  text = text.replace(/((?:₹|\brs\.?|\binr)\s*)((?:[\d,]{3,7}(?:\s*(?:,|&|and|\/|\|)\s+))+[\d,]{3,7})/gi, (_, k: string, list: string) => list.split(/\s*(?:,\s|&|and|\/|\|)\s*/).filter(Boolean).map((n) => `${k}${n.replace(/,$/, "")}`).join(" ; "));
  // What stands before an amount on its own line. When the amount starts the line, the label above it counts ("Prize pool", then "₹50,000"), unless that line has its own amount.
  const before = (i: number) => { const a = text.lastIndexOf("\n", i - 1) + 1, head = text.slice(a, i); if (/[a-z]{3}/i.test(head) || !a) return head.slice(-60); const up = text.slice(text.lastIndexOf("\n", a - 2) + 1, a); return `${/(?:₹|\brs|\binr)\.?\s*\d/i.test(up) ? "" : up.slice(-60)}${head}`; };
  const lineAt = (i: number) => text.slice(text.lastIndexOf("\n", i - 1) + 1, (text.indexOf("\n", i) + 1 || text.length + 1) - 1), found = [...text.matchAll(/(?:₹|\brs|\binr)\.?\s*([\d,]{2,9})(?:\.\d{2})?(?:\s*\/-)?(?![ \t]*(?:lakh|lac|crore|cr\b|k\b|,?\d))/gi)]
    .filter((m) => !/\b(prize|prizes|win|worth|pool|cash|award|reward|stipend|valued|funding|save|off)\b/i.test(before(m.index!)) && !/\bdiscount\s*(?:(?:of|worth|is|:|-)\s*)?(?:up ?to\s*)?(?:flat\s*)?$|\((?:optional|extra)\)|\b(?:add[- ]?ons?|on rent|rentals?|optional)\b|\b(?:(?:transfer|cancell?ation|reschedul\w+|penalty|late) (?:charges?|fees?)|refundable|security deposit|parking|carry)\b/i.test(before(m.index!)))
    .filter((m) => !/\b(?:winners?|runners?(?:[- ]?up)?|(?:first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th) (?:place|position|rank))\b/i.test(before(m.index!)))   // "Runner-up: ₹20,000" is a prize
    .filter((m) => !/^\s*(?:(?:per|each|\/)\s*(?:person|head|pax|couple|ticket|booking)\s+)?(?:(?:[-–]\s*[\d,]+\s*)?in cash|off|discount|cash ?back|voucher|worth|(?:in |of |total )?(?:cash |total )?(?:prizes?|rewards?|awards?|grants?|funding|scholarships?))\b/i.test(text.slice(m.index! + m[0].length, m.index! + m[0].length + 34)))
    .filter((m) => !DEPOSIT.test(before(m.index!)) && !ADVANCE.test(text.slice(m.index! + m[0].length, m.index! + m[0].length + 60)) && !(Number(m[1].replace(/,/g, "")) < 300 && FARE.test(lineAt(m.index!)) && !/\b(?:entry|fees?|registration|price|per person)\b/i.test(before(m.index!))) && !(/\b(?:reserve|block|book)\b/i.test(before(m.index!)) && /\b(?:balance|remaining)\b/i.test(lineAt(m.index!))));   // "Reserve with Rs 400, balance at the campsite" isn't the price
  const tail = (m: RegExpMatchArray) => text.slice(m.index! + m[0].length, m.index! + m[0].length + 24), num = (m: RegExpMatchArray) => m[1].replace(/,/g, "");
  const kid = (m: RegExpMatchArray) => (/\b(?:child(?:ren)?|kids?|infants?|toddlers?)\b[^₹]*$/i.test(before(m.index!)) && !/\badults?\b[^₹]*$/i.test(before(m.index!)) && !/^\s*(?:\/-)?\s*per adult/i.test(tail(m))) || /^\s*(?:\/-)?\s*(?:per|each|a|for)\s*(?:child|kid)\b/i.test(tail(m)), grown = (m: RegExpMatchArray) => !kid(m) && (/\badults?\b[^₹]*$/i.test(before(m.index!)) || /^\s*(?:\/-)?\s*(?:per|each)\s*adult/i.test(tail(m)));
  // Where a page lists adults and children apart, "Starting from ₹999" is the child's ticket, so it goes too.
  const small = new Set(found.filter(kid).map(num)), old = new Set(found.filter(grown).map(num)), big = found.filter((m) => !kid(m) && !(old.size && small.has(num(m)) && !old.has(num(m)))), all = (big.length ? big : found).map((m) => Number(m[1].replace(/,/g, ""))).filter((n) => n >= 20 && n <= 200000);
  const free = /\b(free entry|entry (?:is )?free|free of (?:cost|charge)|no (?:entry|registration) fees?|(?:registration|event|entry|admission) (?:is )?(?:absolutely |completely )?free|(?:registration|entry|participation) (?:fees?|charges?)\s*[:–-]?\s*(?:is )?(?:free|nil|none|zero)|free (?:registration|admission|event)|free to (?:join|attend)|free for (?:all|everyone|anyone|students)|(?:it'?s|absolutely|totally|completely) free|free community (?:run|ride|walk|event|session))\b/i.test(text.split("\n").filter((l) => !/\b(?:child(?:ren)?|kids?|infants?|below \d+|under \d+)\b/i.test(l)).join("\n"));   // "Children below 4: free" isn't a free event
  // "₹499 onwards" or "starting at ₹499", with no dearer price anywhere on the page.
  const up = (m: RegExpMatchArray) => /^\s*(?:\/-)?\s*(?:(?:per|each|a|\/)\s*(?:person|head|pax|ticket)\s*)?(?:onwards?|upwards?|and (?:up|above)|\+)(?![\w₹])/i.test(tail(m)) || /\b(?:start(?:s|ing)?|begin(?:s|ning)?)\s*(?:price\s*)?(?:at|from|:|-)?\s*$|\b(?:tickets?|prices?|entry|passes?|fees?)\s+from\s*$/i.test(before(m.index!));
  if (all.length) return { min: free ? 0 : Math.min(...all), max: Math.max(...all), ...(!free && new Set(all).size === 1 && (big.length ? big : found).some(up) ? { from: true } : {}) };
  return { min: free ? 0 : null, max: null };
}

// ---- The deeper story: headings and bullets sorted into plain groups
const BUCKET: [keyof Details | "skip" | "who" | "where" | "place", RegExp][] = [
  ["refund", /\b(refund|cancellation)\b/i],
  ["programme", /\b(agenda|schedule|itinerary|programme|program flow|event flow|flow of|timeline|run of show|plan for the|day \d|order of)\b/i],
  ["bring", /\b(what to (?:bring|carry|wear|pack)|things to (?:carry|bring|pack)|to (?:carry|bring)|dress ?code|attire|gear|pre-?requisites?|you(?:'ll)? need)\b/i],
  ["skip", /\b(not included|exclusions?|excludes|about (?:the )?artists?|set ?list|top (?:songs|tracks)|popular (?:songs|tracks)|(?:become|be|apply (?:to|as)(?: be)?|call for|nominate|suggest) (?:an? |our )?(?:judges?|speak(?:ers?)?|partners?|sponsors?|volunteers?|artists?|perform(?:ers?)?|mentors?))\b/i],
  ["place", /\bfacilities\b/i],
  ["gets", /\b(what(?:'s| is) included|inclusions?|includes?|you(?:'ll)? (?:get|receive|learn|gain)|perks|highlights?|benefits|takeaways?|what to expect|expect|why (?:join|attend|come)|what (?:we'll|you'll|will) (?:do|cover|happen)|what'?s (?:happening|in store|on))\b/i],
  ["people", /\b(speakers?|line-?up|artists?|performers?|performing|featuring|judges?|mentors?|panel(?:ists)?|facilitators?|hosted by|your hosts?|on stage|taking the stage)\b/i],
  ["who", /\b(who (?:should|can|is it|is this|it'?s for)|for whom|perfect for|ideal for|eligib)/i],
  ["where", /\b(venue|location|address|meeting point|reporting|how to reach|directions|parking|getting there)\b/i],
  ["rules", /\b(terms|t ?& ?c|rules?|guidelines?|polic(?:y|ies)|code of conduct|important|please note|note|disclaimer|do'?s (?:and|&) don'?ts|safety|things to (?:know|note|remember))\b/i],
];
const TIME_LINE = /^[-–\s]*((?:\d{1,2}[:.]\d{2}|\d{1,2})\s*(?:am|pm|hrs)?(?:\s*(?:-|–|—|to)\s*(?:\d{1,2}[:.]\d{2}|\d{1,2})\s*(?:am|pm|hrs)?)?)\s*[-–—:|)]*\s+(.{3,})$/i;
const JUNK = /\b(whatsapp|follow us|subscribe|click here|link in bio|dm us|swipe|copyright|all rights|privacy policy|cookie|book now|register now|tickets? (?:here|now)|download the app|log ?in|sign ?up|view more|read more|limited seats? only)\b/i;
const MENU = /^(?:home|about(?: us)?|events?|archives?|gallery|contact(?: us)?|sponsors?|partners?|(?:core |our |web )?team\b.{0,20}|workforce|intercity|faqs?|schedule|blog|media|careers?|shop|merch\w*|accommodation|competitions?|workshops?|speakers?)$/i;
/** Buttons, days, practical notes and whole sentences that sit near a line-up. None of them is a person or a band. */
const NO_NAME = /^(?:share|save|view|see|know|read|learn|load|show|more|back|next|prev\w*|open|close|menu|home|search|book|buy|get|register|tickets?|sold|rsvp|follow|watch|play|abstract|agenda|date|time|venue|location|mon|tues?|wed|thu|thurs|fri|sat|sun|(?:mon|tues|wednes|thurs|fri|satur|sun)day|singers?|artists?|speakers?|hosts?|dj|band|comedians?|musicians?|performers?|guests?|solo|and more|others?|more ?all)$|^an?\s|^(?:share|save|view|see|know|read|learn|load|show|get|buy|book|open|join|meet|watch|find|become|experience|discover|celebrat\w*|creating|sung|where|of the|this|that|your|our|it.s)\b(?=.*\s)|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|^[\d\s:%.,–-]+(?:[ap]m)?$|\b(?!prof|shri|smt|miss|capt|maj|gen)[a-z]{3,}\.\s|https?:|[.!?:]$|["“”]|\b(?:is|are|was|were|will|can|has|have|been|with|from|into|across|available|allowed|limited|included|accessib\w*|subtitles?|languages?|drinks?|food|parking|entry|alcohol|veg|tickets?|seats?|gates?|doors?|purchased?|conference|workshop|summit|festival|nominee|award\w*|winner|runner.?up|hotel|institute|college|university|studios?|map|office|now|tour)\b/i;
const JOB = /^(?:co-?)?(?:founder|director|ceo|cto|cfo|coo|cio|head|manager|consultant|professor|lecturer|expert|lead|partner|president|vice president|engineer|author|editor|producer|actor|writer|investor|researcher|scientist|designer|principal|chair\w*|secretary|trustee|curator|moderator|host|singer|comedian|musician|composer|vocalist|guitarist|drummer|poet|trainer|coach|physicist|mathematician|economist|associate|senior|chief|general|managing|executive)\b/i;
/** The names in one line of a line-up: "A, B and more" gives two, "A - Founder, X" gives one with a role, and a button gives none. */
export function namesIn(line: string): { name: string; role?: string }[] {
  const t = line.replace(/\s*(?:,|&|\band)?\s*(?:and )?(?:many )?(?:more|others)\.?$/i, "").replace(/[;,.]+$/, "").trim(), ok = (n: string) => n.length > 2 && n.length < 46 && n.split(/\s+/).length <= 6 && /^[^a-z\s]/.test(n) && !NO_NAME.test(n) && !JOB.test(n);
  const parts = t.split(/\s*[;,]\s*/); if (parts.length > 1 && !/\s[-–—|]\s/.test(t) && parts.every((p) => ok(p.replace(/^and\s+/i, "")))) return parts.map((p) => ({ name: p.replace(/^and\s+/i, "") }));
  const [n, ...rest] = t.split(/\s+[-–—|]\s+|\s*\(|, (?=[A-Z])/), role = rest.join(", ").replace(/\)$/, "").trim(); return n && ok(n.trim()) ? [{ name: n.trim(), role: role && role.length > 2 ? cut(role, 80) : undefined }] : [];
}
/** A moving banner is printed many times over on the page. Once is enough. */
const unloop = (t: string) => (t.length > 1600 ? t : t.replace(/(\S.{8,110}?\S)(?:[\s|•*–-]+\1){1,}/g, "$1"));
/** "Gujarat 14 Feb / Bangalore 21 Feb / Mumbai 28 Mar" is the site's own ticker, not a line about this plan. */
export const BANNER = (t: string) => (t.match(/\b\d{1,2}(?:st|nd|rd|th)? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*/gi) ?? []).length >= 3 && t.length < 260;
export function readDetails(input: string[], limit = 8): Details {
  const d: Details & { who?: string[]; where?: string[]; place?: string[] } = {}; let mode: string | null = null, menu = 0, miss = 0;
  /** Two lines in a row that name nobody mean the line-up is over. */ const person = (t: string) => { const p = (d.people ??= []), got = namesIn(t).filter((x) => !p.some((y) => y.name.toLowerCase() === x.name.toLowerCase())); if (got.length) { miss = 0; p.push(...got.slice(0, 14 - p.length)); return true; } const last = p.at(-1); if (last && !last.role && JOB.test(t) && t.length < 90) { last.role = cut(t, 80); miss = 0; return true; } if (++miss >= 2) mode = null; return false; }; const intro: string[] = [], loose: string[] = [];
  const put = (k: string, v: string) => { if (/:$/.test(v)) return; const t = cut(v, 150), a = ((d as Record<string, unknown>)[k] ??= []) as string[]; if (a.length < limit && t.length > 3 && !a.includes(t)) a.push(t); };
  for (const rawLine0 of input) {
    const rawLine = unloop(rawLine0), head = rawLine.startsWith("## "), bullet = /^[-*•·▪►✓✔→]|^\d{1,2}[.)]\s/.test(rawLine), t = clean(rawLine.replace(/^##\s+|^[-*•·▪►✓✔→\s]+|^\d{1,2}[.)]\s+/g, "")); if (!t || t.length < 3) continue;
    const time = t.match(TIME_LINE);
    if (time && /am|pm|hrs|[:.]\d{2}/i.test(time[1])) { const p = (d.programme ??= []), what = cut(time[2], 120); if (p.length < 16 && !JUNK.test(what) && !p.some((x) => x.what === what)) p.push({ time: time[1].replace(/\s+/g, " ").replace(/([ap]m)/gi, (x) => x.toUpperCase()).trim(), what }); continue; }
    const label = t.match(/^([^:]{3,46}):\s*(.*)$/), titleish = head || (!bullet && t.length < 58 && (/:$/.test(t) || /^[A-Z0-9 '&?!/,-]{5,}$/.test(t) || !/[.!,]$/.test(t))) || !!label;
    if (titleish) { const h = label ? label[1] : t, hit = BUCKET.find(([, re]) => re.test(h)); if (hit) { mode = hit[0]; miss = 0; if (label?.[2] && mode === "people") person(label[2]); else if (label?.[2] && mode !== "skip") put(mode, label[2]); continue; } if (head) { if (mode === "people" && namesIn(t).length) { person(t); continue; } mode = null; continue; } }
    if (JUNK.test(t) || /^https?:/.test(t)) continue;
    if (mode === "skip") continue;
    if (mode === "refund") { d.refund ??= cut(t, 200); continue; }
    if (mode === "people") { person(t); continue; }
    if (mode && mode !== "programme" && (bullet || t.length < 160)) { put(mode, t); continue; }
    if (!mode && t.length > 40 && !BANNER(t)) intro.push(t); else if (bullet && !mode) { if (MENU.test(t)) menu++; loose.push(t); }
  }
  if (menu < 3) for (const t of loose) if (!MENU.test(t)) put("gets", t);   // "About, Events, Sponsors, Contact" is the site's menu, not what you get
  if (intro.length) d.quote = cut(intro[0].length < 90 && intro[1] ? `${intro[0]} ${intro[1]}` : intro[0], 230);
  if (d.programme && d.programme.length < 2) delete d.programme;
  const know = [...(d.who ?? []).slice(0, 3), ...(d.where ?? []).slice(0, 2), ...(d.place ?? []).slice(0, 4)]; if (know.length) d.know = know; delete d.who; delete d.where; delete d.place; if (!d.people?.length) delete d.people;
  return d;
}

export const readOutsiders = (t: string): string | null => /\b(open (?:to|for) (?:all|everyone|the public)|open to students (?:from|of) (?:all|any)|students? from (?:all|any|other) colleges?|inter-?college)\b/i.test(t) ? "Yes, the page says it's open to others" : /\b(only for (?:our|iit|iim|nmims|college) students|internal event|students of (?:the )?(?:college|institute) only)\b/i.test(t) ? "No, for that college only" : null;
export const soloFriendly = (t: string) => /\b(solo|alone|by yourself|come as you are|strangers|new people|make (?:new )?friends|meet (?:new|like|other|fellow)|mixer|networking|network with|community|run club|social run|meetup|team-?mates|find a team|individuals?)\b/i.test(t);
export const statusOf = (t: string): Event["status"] => (/\b(?:event|show|run|ride|session)?\s*(?:is|has been|stands)?\s*(?:cancelled|canceled|called off)\b/i.test(t) && !/\b(refund|if|in case|unless|cancellation|cannot be|can't be|once|policy)\b[^.]{0,60}\b(?:cancel)/i.test(t)) ? "cancelled" : /\b(sold ?out|registrations? (?:are |is )?(?:closed|full)|houseful|house full|slots? (?:are )?full)\b/i.test(t) ? "sold-out" : /\bpostponed\b/i.test(t) ? "postponed" : "on";
