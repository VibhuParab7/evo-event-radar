// Web addresses that used to belong to a fest and now belong to someone else.
// EVO never opens them, and a link to one is shown as plain text.
export type Gone = { host: string; was: string; now: string; sheet: string };
export const GONE: Gone[] = [
  { host: "almafiesta.in", was: "Alma Fiesta, IIT Bhubaneswar", now: "Sends you to an unrelated member login page", sheet: "Yes, please remove it" },
  { host: "techniche.org", was: "Techniche, IIT Guwahati", now: "A betting guide. The real site is `techniche.org.in`", sheet: "No" },
  { host: "amalthea.in", was: "Amalthea, IIT Gandhinagar", now: "A business consulting firm", sheet: "No" },
  { host: "anwesha.live", was: "Anwesha, IIT Patna", now: "Sends you to a casino site", sheet: "No" },
  { host: "tryst-iitd.org", was: "Tryst, IIT Delhi", now: "Gambling page. The real site is `trystiitd.org`", sheet: "No, yours is the right one" },
  { host: "ecelliitbhu.com", was: "E-Cell, IIT BHU", now: "Gambling page", sheet: "No" },
  { host: "ignus.co.in", was: "Ignus, IIT Jodhpur", now: "Expired, \"renew this domain\" page", sheet: "No" },
  { host: "tirutsava.com", was: "Tirutsava, IIT Tirupati", now: "Sends you to a dog spa's website", sheet: "No" },
];
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
export const unsafe = (url?: string | null) => { const h = hostOf(url ?? ""); return !!h && GONE.some((g) => h === g.host || h.endsWith(`.${g.host}`)); };

const BETS = /\b(?:casinos?|bookmakers?|bookies?|sportsbooks?|betting|slot gacor|togel|judi|roulette|blackjack|free spins|satta|matka|odds)\b/gi;
const SOLD = /\bdomain (?:name )?(?:is |may be |has )?(?:for sale|expired|parked)|\brenew (?:this|your) domain|\bbuy this domain|\bthis domain (?:is|may be|has)\b/i;
const CAMPUS = /\bIITs?\b|\bIIMs?\b|Indian Institute|\bcampus\b|\bcolleges?\b|\bstudents?\b|\buniversity\b/i;
const FEST = /\bfest(?:ival)?\b|\b(?:summit|conference|conclave)\b|\bpro ?(?:nites?|shows?)\b|\bcompetitions?\b|\bregistrations? (?:is |are )?(?:now )?open\b/i;
/** Does this page look like a fest's site that was sold or lost? A real fest page with any words on it mentions its campus. */
export const takenOver = (text: string, /** the fest. A page that is still loading may show only its name and a menu */ name = "") => !CAMPUS.test(text) && (SOLD.test(text) || new Set([...text.matchAll(BETS)].map((m) => m[0].toLowerCase())).size >= 3 || (text.length > 900 && !(name && text.toLowerCase().includes(name.toLowerCase()) && FEST.test(text))));
