// The same event from several sites becomes one event with several links. The organiser's own version wins.
import type { Event } from "../src/lib/types.ts";
import { dayKey } from "../src/lib/time.ts";
import { km, typedIn } from "../src/lib/rules.ts"; import { f } from "../src/lib/time.ts"; import { aliasOf, areaOf, AREAS } from "./places.ts";
const STOP = new Set("the a an of at in on and with for to by ft feat live mumbai bombay india powai bandra andheri 2026 2027 edition event tickets buy book season vol volume official presents present day night".split(" "));
/** "Valentine's" and "Valentines", "NYE" and "New Year's Eve" are one word each way. */
const plainWords = (t: string) => t.toLowerCase().normalize("NFKD").replace(/['’`](?=s\b)/g, "").replace(/\bnye\b/g, "new years eve").replace(/\bnew year(?= eve\b)/g, "new years");
export const words = (t: string) => new Set(plainWords(t).replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)));
/** "She Run" and "Sherun", "Maratha X" and "MarathaX" are one name. */
const glue = (t: string) => plainWords(t).replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => !STOP.has(w) && !/^20\d\d$/.test(w)).join(""), glued = (a: string, b: string) => { const x = glue(a); return x.length > 6 && x === glue(b); };
export function alike(a: string, b: string) { const x = words(a), y = words(b); if (!x.size || !y.size) return 0; if (glued(a, b)) return 1; let n = 0; for (const w of x) if (y.has(w)) n++; return n / Math.min(x.size, y.size); }
const RANK = { official: 3, seller: 2, listing: 1 };
const rank = (e: Event) => Math.max(...e.sources.map((s) => RANK[s.kind])) + (e.details?.programme ? .3 : 0) + (e.at ? .2 : 0) + e.confidence / 10;
/** The pin is only the middle of an area, so its distance to another pin means nothing. */
const ROUGH = "The map pin shows the area, not the exact spot.", rough = (e: Event) => !!e.flags?.includes(ROUGH), plain = (t: string) => plainWords(t).replace(/[^a-z0-9]+/g, " ").trim();
const minutes = (a: Event, b: Event) => Math.abs(+new Date(a.start) - +new Date(b.start)) / 6e4;
/** One site gives the whole day, another only the final hour of it. */
const inside = (a: Event, b: Event) => [[a, b], [b, a]].some(([x, y]) => !!x.end && dayKey(x.end) === dayKey(x.start) && +new Date(y.start) >= +new Date(x.start) && +new Date(y.start) < +new Date(x.end));
/** lu.ma/x and luma.com/x?utm=1 are one page. */
export const plainUrl = (u: string) => u.toLowerCase().replace(/^https?:\/\/(www\.|m\.|in\.)?/, "").replace(/^lu\.ma\//, "luma.com/").replace(/[?#].*$/, "").replace(/\/$/, "");
/** Words that turn up in hundreds of names, so they don't prove two listings are one event. */
const COMMON = new Set("new year years eve nye party bash christmas xmas carnival celebration workshop open mic comedy show standup stand up music concert dj run trek camp camping meetup walk fest festival class session dinner brunch sunday saturday friday midnight countdown gala bollywood masquerade neon glow retro biggest welcome hello let lets edition special unlimited celebrations celebrate celebrating rooftop poolside pool couples couple ladies unlimited grand mega big best fun club lounge bar cafe hotel royale magic golden".split(" "));
const rare = (t: string) => [...words(t)].filter((w) => !COMMON.has(w)).length, sameName = (a: Event, b: Event) => plain(a.title) === plain(b.title);
/** One site gives the whole run of a festival or a contest, another only its last day. Names must match nearly word for word, so a show inside a festival stays separate. */
const days = (e: Event) => [dayKey(e.start), dayKey(e.end ?? e.start)] as const; export const equal = (a: string, b: string) => { const x = words(a), y = words(b); if (glued(a, b)) return 1; let n = 0; for (const w of x) if (y.has(w)) n++; return x.size && y.size ? n / Math.max(x.size, y.size) : 0; };
function withinRun(a: Event, b: Event) { const [s, x] = days(a), [t, y] = days(b); return (s !== x || t !== y) && s <= y && t <= x && equal(a.title, b.title) >= .75 && rare(a.title) >= 2 && rare(b.title) >= 2 && !a.sources.some((p) => b.sources.some((q) => q.name === p.name)) && (!a.area || !b.area || a.area === b.area || alike(a.venue, b.venue) >= .5 || (km(a.at, b.at) ?? 9) < 1.2); }
/** "Check the event page" isn't a place, so it can't disagree with one. */
const VAGUE = /^(?:not stated|(?:multiple|various|different|several) (?:venues|locations|cities)|check the|address shown|shown (?:on|after)|venue (?:shared|to be|shown)|start point not|to be announced|tba|tbd)/i, vague = (e: Event) => VAGUE.test(e.venue), tight = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12), /** "Yashwant Rao Chavan" and "Yashwantrao Chavan" are one hall. */ oneHall = (a: Event, b: Event) => alike(a.venue, b.venue) >= .5 || (tight(a.venue).length > 9 && tight(a.venue) === tight(b.venue));
/** The pages a plan came from and the page its button opens. A home page says nothing about which event it is. */
/** One page for a whole month of plays says nothing about which play it is. */
const MONTH_PAGE = /^prithvitheatre\.org\/booktickets$/, LINKS = new WeakMap<Event, Set<string>>(), links = (e: Event) => { let s = LINKS.get(e); if (!s) LINKS.set(e, (s = new Set([...e.sources.map((x) => plainUrl(x.url)).filter((u) => !MONTH_PAGE.test(u)), ...[plainUrl(e.action.url)].filter((u) => /\/.{4,}/.test(u))]))); return s; };
const shared = (a: Event, b: Event) => { const y = links(b); for (const u of links(a)) if (y.has(u)) return true; return false; };
/** "Foo Fighters India Tour 2027" on one site and "Foo Fighters and The Pretty Reckless" on another, in one hall on one day: the same act, so the same show. */
const TOUR = /\b(?:tour|live|concert|in mumbai)\b/i, act = (t: string) => [...words(t)].filter((w) => !COMMON.has(w)).slice(0, 2).join(" ");
const oneAct = (a: Event, b: Event) => /culture|after-dark/.test(a.section) && /culture|after-dark/.test(b.section) && (TOUR.test(a.title) || TOUR.test(b.title)) && act(a.title).includes(" ") && act(a.title) === act(b.title) && !vague(a) && !vague(b) && oneHall(a, b) && (!!a.timeUnknown || !!b.timeUnknown || minutes(a, b) <= 180) && !a.sources.some((p) => b.sources.some((q) => q.name === p.name));
/** "Thane" or "Not stated" isn't a hall. When the other page names the ground, that name is used. */
const bare = (e: Event) => vague(e) || plain(e.venue) === plain(e.area ?? "") || /^(?:mumbai|navi mumbai|thane|iit bombay|- ?मुंबई)$/i.test(e.venue.trim());
/** Two groups run the same trek or midnight ride on one night, each with its own leader, price and meeting point. Their own pages are two plans. */
/** Two Meetup groups belong to Treks and Trails and post its trips. */ const ONE: Record<string, string> = { "mumbai hikers": "treks and trails", "mumbai weekend events": "treks and trails" };
const who = (e: Event) => { const n = plain(e.organiser.name); return ONE[n] ?? n; }, rivals = (a: Event, b: Event) => { if (!/^(?:outdoors|ride)$/.test(a.section) || !/^(?:outdoors|ride)$/.test(b.section)) return false; const real = (e: Event) => e.sources.some((s) => s.kind === "official") && !!who(e) && who(e) !== "not stated"; return real(a) && real(b) && who(a) !== who(b) && alike(who(a), who(b)) < .5; };
/** Each name has a word of its own: "Karjat riverside camping", "Karjat camping with DJ and pool". */
const apartNames = (a: Event, b: Event) => { const x = words(a.title), y = words(b.title), only = (p: Set<string>, q: Set<string>) => [...p].some((w) => !q.has(w) && !/^(?:from|near|trip|weekend|day|easy|\d+)$/.test(w)); return only(x, y) && only(y, x); };
/** "New Year's Eve Party" is the name of a hundred parties. When two titles share only words like these, the hall has to match as well. */
const onlyCommon = (a: Event, b: Event) => { const y = words(b.title); return ![...words(a.title)].some((w) => !COMMON.has(w) && !/^\d+$/.test(w) && y.has(w)); };
/** A club holds one party at a time: the same bar, the same minute, two sites, and a word in common. */
const oneSite = (a: Event, b: Event) => a.sources.some((p) => b.sources.some((q) => q.name === p.name));
const oneParty = (a: Event, b: Event) => a.section === "after-dark" && b.section === "after-dark" && !bare(a) && !bare(b) && plain(a.venue).length > 4 && plain(a.venue) === plain(b.venue) && !a.timeUnknown && !b.timeUnknown && minutes(a, b) <= 5 && !oneSite(a, b) && [...words(a.title)].some((w) => words(b.title).has(w));
/** "Navi Mumbai Marathon" and "Navi Mumbai Marathon Run for Education", one morning in Kharghar: a suburb has one marathon of that name a day. */
const RACE = /^(?:marathon|half|full|run|race|runs?|walk|walkathon|fun|annual|charity|night|kms?|timed|\d+k?m?)$/;
const oneRace = (a: Event, b: Event) => a.section === "run" && b.section === "run" && alike(a.title, b.title) >= .99 && [...words(a.title)].some((w) => !RACE.test(w) && words(b.title).has(w)) && /\bmarathon\b/i.test(a.title) && /\bmarathon\b/i.test(b.title) && (!!a.timeUnknown || !!b.timeUnknown || minutes(a, b) <= 90) && (km(a.at, b.at) ?? 99) < 8;
/** "Mumbai Half Marathon", "Bandra Half Marathon" and "Times Internet Half Marathon" are three races. Place names are filler in most titles, but in these they are the name. */
const SPOT = /\b(?:mumbai|bandra|andheri|powai)\b/g, spots = (e: Event) => new Set(plainWords(e.title).replace(/\bbombay\b/g, "mumbai").match(SPOT) ?? []), ownWords = (e: Event) => [...words(e.title)].filter((w) => !RACE.test(w) && !/^(?:east|west|north|south)$/.test(w));
export function otherRace(a: Event, b: Event) {
  if (a.section !== "run" || b.section !== "run") return false; const x = ownWords(a), y = ownWords(b), p = spots(a), q = spots(b), holds = (m: Set<string>, n: Set<string>) => [...n].every((w) => m.has(w)); if (x.length && y.length) return false;
  return !x.length && !y.length ? !(p.size && q.size && (holds(p, q) || holds(q, p))) : !(p.size && p.size === q.size && holds(p, q));
}
/** "Central Park" out of "Navi Mumbai, Central Park, Sector 23, Kharghar". */
const park = (e: Event) => `${e.venue} ${e.address ?? ""}`.match(/\b([A-Z][\w'.]+ (?:Park|Ground|Grounds|Stadium|Maidan|Gymkhana))\b/)?.[1].toLowerCase();
/** `apart` is true when one site lists this name in several places on the same day. Those are separate gatherings. */
export function same(a: Event, b: Event, apart = false) {
  if (a.id === b.id && typedIn(a)) return true;                                                                                                                               // two copies of one typed plan
  // One name, one minute, one spot on the map: the same plan, even when two sites call the area Ghatkopar and Vikhroli.
  if (a.section === "run" && b.section === "run" && plain(a.title) === plain(b.title) && !a.timeUnknown && !b.timeUnknown && minutes(a, b) <= 5 && !rough(a) && !rough(b) && (km(a.at, b.at) ?? 9) < .3) return true;
  // Two marathons don't start in one park on one morning.
  if (a.section === "run" && b.section === "run" && dayKey(a.start) === dayKey(b.start) && /\bmarathon\b/i.test(a.title) && /\bmarathon\b/i.test(b.title) && park(a) && park(a) === park(b) && (km(a.at, b.at) ?? 9) < 6) return true;
  if (otherRace(a, b) && !sharedPage(a, b)) return false;
  // One address, one day: the same event. A calendar page that lists many races under its own address is the exception, so the names must agree there.
  if (shared(a, b) && dayKey(a.start) === dayKey(b.start) && (!a.sources.some((s) => b.sources.some((t) => t.name === s.name)) || alike(a.title, b.title) >= .4)) return true;
  if (rivals(a, b)) return false;
  if (/after-dark|culture|wild|outdoors/.test(a.section) && /after-dark|culture|wild|outdoors/.test(b.section) && onlyCommon(a, b) && !(oneHall(a, b) && !bare(a) && !bare(b)) && !(sameName(a, b) && !a.timeUnknown && !b.timeUnknown && minutes(a, b) <= 5 && (vague(a) || vague(b)))) return false;
  // One group's "Karjat riverside camping" and "Karjat camping with DJ and pool" are two camps with two prices.
  if (/^(?:outdoors|ride)$/.test(a.section) && /^(?:outdoors|ride)$/.test(b.section) && apartNames(a, b) && a.sources.some((s) => s.kind === "official" && b.sources.some((x) => x.name === s.name && plainUrl(x.url) !== plainUrl(s.url)))) return false;
  // A listing that links to the seller's own page is that page, even when it gives the whole run and the seller only the next day.
  if (dayKey(a.start) !== dayKey(b.start)) { const [s, x] = days(a), [t, y] = days(b), page = s <= y && t <= x && equal(a.title, b.title) >= .75 && shared(a, b) && !a.sources.some((p) => b.sources.some((q) => q.name === p.name)); return page || withinRun(a, b); }
  if (!apart && (vague(a) || vague(b)) && !a.timeUnknown && !b.timeUnknown && minutes(a, b) <= 5 && equal(a.title, b.title) >= .99 && words(a.title).size >= 2) return true;
  // One hall by name, at one time, under nearly one title. Two sellers can still put it in different neighbourhoods.
  if (!bare(a) && !bare(b) && plain(a.venue).length > 6 && plain(a.venue) === plain(b.venue) && !a.timeUnknown && !b.timeUnknown && minutes(a, b) <= 15 && alike(a.title, b.title) >= .75) return true;
  // A summit, a race or a contest happens once a day in one hall, so two sellers an hour or two apart mean one event. A comedy club has an early and a late show.
  if (!apart && !/culture|after-dark|wild/.test(a.section) && !bare(a) && !bare(b) && plain(a.venue).length > 12 && plain(a.venue) === plain(b.venue) && (!!a.timeUnknown || !!b.timeUnknown || minutes(a, b) <= 180 || inside(a, b)) && alike(a.title, b.title) >= .75 && !a.sources.some((p) => b.sources.some((q) => q.name === p.name))) return true;
  // One race a morning starts from one spot, whatever each seller calls it.
  if (!apart && a.section === "run" && b.section === "run" && !bare(a) && !bare(b) && plain(a.venue) === plain(b.venue) && (!!a.timeUnknown || !!b.timeUnknown || minutes(a, b) <= 120) && alike(a.title, b.title) >= .99 && /\b(?:marathon|run|race|10k|5k|walkathon)\b/i.test(a.title) && (who(a) === "not stated" || who(b) === "not stated" || who(a) === who(b))) return true;
  if (!apart && (oneParty(a, b) || oneRace(a, b))) return true;
  if (a.area && b.area && a.area !== b.area && (apart || [areaOf(a.title) === a.area, areaOf(b.title) === b.area].some(Boolean))) return false;
  if (!apart && oneAct(a, b)) return true;
  if (sameName(a, b) && (alike(a.venue, b.venue) >= .5 || (!rough(a) && !rough(b) && (km(a.at, b.at) ?? 9) < .4))) return true;                          // one name, one place, one day
  if (sameName(a, b) && rare(a.title) >= 3 && !apart && !a.sources.some((s) => b.sources.some((x) => x.name === s.name))) return true;                                                 // two sites that disagree about the place
  if (sameName(a, b) && rare(a.title) >= 2 && !a.timeUnknown && !b.timeUnknown && minutes(a, b) <= 5) return true;
  if (sameName(a, b) && rare(a.title) >= 2 && !apart && !!a.area && a.area === b.area && (!!a.timeUnknown || !!b.timeUnknown) && !a.sources.some((s) => b.sources.some((x) => x.name === s.name))) return true;   // one site names the campus, another the hall inside it
  const t = alike(a.title, b.title), blur = rough(a) || rough(b) || (bare(a) && !vague(a)) || (bare(b) && !vague(b)), d = blur ? null : km(a.at, b.at), here = !!a.area && a.area === b.area, near = d != null ? d < 1.2 : (blur && here) || alike(a.venue, b.venue) >= .5, close = a.timeUnknown || b.timeUnknown || minutes(a, b) <= 60;
  if (plain(a.title) === plain(b.title) && words(a.title).size >= 3 && a.sources.some((s) => b.sources.some((x) => x.name === s.name))) return true;             // one seller listing the same thing twice
  if (t >= .9 && here && words(a.title).size >= 2 && minutes(a, b) <= 15) return true;                                                                                    // same ride, two sellers, pins a street apart
  return (t >= .75 && (near || (d == null && !(a.area && b.area && !here))) && close) || (t >= .5 && near && minutes(a, b) <= 30 && words(a.title).size > 1);
}
/** For a race or a tournament the organiser's own page decides whether it is for children. A guide may have seen only the parent-and-child class. */
export function join(a: Event, b: Event): Event {
  const [top, low] = rank(a) >= rank(b) ? [a, b] : [b, a], flags = new Set([...(top.flags ?? []), ...(low.flags ?? [])]);
  // The organiser gives no time and only a guide does. The page says so. An event I checked by hand keeps "Not stated".
  const typed = typedIn(top), guess = !!top.timeUnknown && !low.timeUnknown && top.sources.some((s) => s.kind === "official") && low.sources.every((s) => s.kind === "listing"), hold = guess && typed, clockFrom = top.timeUnknown && !low.timeUnknown && !hold ? low : top;
  if (guess) flags.add(hold ? `${low.sources[0].name} says it starts at ${f.time(low.start)}. The organiser hasn't given a time.` : `The start time comes from ${low.sources[0].name}, not from the organiser.`);
  const twice = !top.timeUnknown && !low.timeUnknown && minutes(top, low) > 20 && top.sources.some((s) => low.sources.some((x) => x.name === s.name)), know = twice ? [`Also at ${f.time(low.start)} the same day.`] : [];
  if (top.area && low.area && top.area !== low.area && !alike(top.venue, low.venue)) flags.add(`Another page gives a different place: ${low.venue}. Check before you go.`);
  if (!twice && !top.timeUnknown && !low.timeUnknown && minutes(top, low) > 20) flags.add(`Another page gives a different start time. This is the ${top.sources[0].name} version.`);
  if (top.price.min != null && low.price.min != null && Math.abs(top.price.min - low.price.min) > 1) flags.add(`Prices differ between pages. This is the ${top.sources[0].name} price.`);
  const exact = rough(top) && low.at && !rough(low); if (exact) flags.delete(ROUGH); const hall = bare(top) && !bare(low) && !/^address shown/i.test(top.venue) && (!top.area || !low.area || top.area === low.area) ? low : top;
  const srcs = [...top.sources, ...low.sources].filter((s, i, all) => all.findIndex((x) => plainUrl(x.url) === plainUrl(s.url)) === i), D = { ...low.details, ...Object.fromEntries(Object.entries(top.details ?? {}).filter(([, v]) => v != null && (!Array.isArray(v) || v.length))) }; if (know.length) D.know = [...new Set([...(D.know ?? []), ...know])];
  return { ...low, ...top, timeUnknown: clockFrom.timeUnknown ? true : undefined, start: clockFrom.start, end: [top.end, hold ? null : low.end].find((x) => x && +new Date(x) > +new Date(clockFrom.start)) ?? null, at: exact ? low.at : top.at ?? low.at, area: top.area ?? low.area, venue: hall !== top && /^iit bombay$/i.test(top.venue) ? `${hall.venue}, IIT Bombay` : hall.venue, address: hall.address ?? top.address ?? low.address,
    price: top.price.min != null || (typed && top.price.note) ? top.price : low.price, age: top.age.min != null || top.age.text ? top.age : low.age, outsiders: top.outsiders ?? low.outsiders, poster: top.poster ?? low.poster, crowd: top.crowd ?? low.crowd, tags: [...new Set([...top.tags, ...low.tags.filter((t) => t !== "family" || top.tags.includes(t) || !(/^(?:run|ride|play)$/.test(top.section) && top.sources.some((s) => s.kind !== "listing")))])], sources: srcs, details: typed && top.details?.about ? top.details : D, posts: [...(top.posts ?? []), ...(low.posts ?? [])].filter((p, i, all) => all.findIndex((x) => x.url === p.url) === i),
    flags: flags.size ? [...flags] : undefined, solo: top.solo || low.solo, firstSeen: [top.firstSeen, low.firstSeen].sort()[0], confidence: Math.min(1, Math.max(top.confidence, low.confidence) + .05), regClose: top.regClose ?? low.regClose };
}
/** One name per neighbourhood, so a filter finds all of it. */
/** The hall's own name knows best: Hiranandani Estate is in Thane, whatever an older reading said. */
const tidyArea = (e: Event): Event => { const far = aliasOf(e.venue), a = ((far === "Thane" || far === "Vashi") && e.area !== "Navi Mumbai" ? far : e.area ?? far)?.replace(/^(Bandra|Andheri|Borivali|Malad|Kandivali|Goregaon|Khar|Santacruz|Vile Parle|Ghatkopar|Mulund|Vikhroli|Dadar|Matunga) (?:West|East|W|E)$/, "$1").replace(/^Bandra Kurla Complex$/, "BKC"); return a === e.area ? e : { ...e, area: a, ...(!e.at && a && AREAS[a] ? { at: AREAS[a], flags: [...new Set([...(e.flags ?? []), ROUGH])] } : {}) }; };
export function merge(list: Event[]) {
  const key = (e: Event) => `${plain(e.title)}|${dayKey(e.start)}`, spread = new Set<string>(), places = new Map<string, Set<string>>();
  for (const e of list) for (const s of e.sources) if (e.area) { const k = `${s.name}|${key(e)}`, set = places.get(k) ?? new Set<string>(); set.add(e.area); places.set(k, set); if (set.size > 1) spread.add(key(e)); }
  const out: Event[] = []; for (const e of list.map(tidyArea).sort((a, b) => rank(b) - rank(a))) {
    const hits = out.map((x, i) => (same(x, e, spread.has(key(e)) || spread.has(key(x))) ? i : -1)).filter((i) => i >= 0), i = hits.sort((p, q) => Number(out[q].area === e.area) - Number(out[p].area === e.area) || minutes(out[p], e) - minutes(out[q], e))[0];
    if (i == null) out.push(e); else out[i] = join(out[i], e);
  }
  return ownIds(twoDates(repeats(out)));
}
/** A marathon or a summit happens once a year. When two pages give it different days, the stronger page wins and the other day is written on it. Days next to each other are a real two-day event. */
const yearOf = (e: Event) => e.title.match(/\b(20\d\d)\b/)?.[1];
const YEARLY = /\b(?:marathon|hackathon|summit|conclave|conference|championships?|competition|awards|expo|olympiad|\w*fest|festival)\b/i;
/** "Startup Competition 2026–27" on its own page, and "Startup Competition 2026–27: Global Entrepreneurship Summit" in a guide. */
const longer = (a: Event, b: Event) => { const head = (e: Event) => plain(e.title.split(/\s*[:|]\s*/)[0]); return head(a) === head(b) && words(head(a)).size >= 2 && oneHall(a, b) && !vague(a) && [a, b].some((e) => e.sources.every((s) => s.kind === "listing")); };
/** One list says Saturday and another says Sunday for the same race of the same year, both without a time. Long races often use the whole weekend, so it becomes one plan over both days. */
const weekend = (x: Event, e: Event) => x.section === "run" && e.section === "run" && !!x.timeUnknown && !!e.timeUnknown && !x.end && !e.end && !!yearOf(x) && yearOf(x) === yearOf(e) && equal(x.title, e.title) >= .99 && !!x.area && x.area === e.area && Math.abs(+new Date(dayKey(x.start)) - +new Date(dayKey(e.start))) === 864e5;
/** "Technova 2027" at one college is one edition. When a guide gives it another day than the college's own page, the college is right. */
const edition = (x: Event, e: Event) => [x, e].every((v) => /^(?:campus|build)$/.test(v.section)) && !!yearOf(x) && yearOf(x) === yearOf(e) && equal(x.title, e.title) >= .99 && oneHall(x, e) && [x, e].some((v) => v.sources.every((s) => s.kind === "listing")) && [x, e].some((v) => v.sources.some((s) => s.kind === "official"));
/** On these sites one page is one event. Two listings that open the same page mean the same event, so when their days differ one of them is out of date. */
const ONE_PAGE = /^(?:unstop\.com|(?:registrations\.)?indiarunning\.com|konfhub\.com|townscript\.com)\//, sharedPage = (x: Event, e: Event) => { const y = links(e); return [...links(x)].some((u) => ONE_PAGE.test(u) && y.has(u)); }, onePage = (x: Event, e: Event) => sharedPage(x, e) && alike(x.title, e.title) >= .6;
/** A guide gives another day for a race that is on sale with several distances: the seller's page is right. */
const soldRun = (e: Event, out: Event[]) => e.section === "run" && e.sources.every((s) => s.kind === "listing") && out.some((x) => x.section === "run" && /20\d\d/.test(x.title) && x.sources.some((s) => s.kind !== "listing") && (x.price.tiers ?? []).length > 1 && equal(x.title, e.title) >= .99);
export function twoDates(list: Event[]) {
  const out: Event[] = []; for (const e of [...list].sort((a, b) => rank(b) - rank(a) || Number(!!a.timeUnknown) - Number(!!b.timeUnknown) || Number(!!b.end) - Number(!!a.end) || +new Date(a.start) - +new Date(b.start))) {
    const w = out.findIndex((x) => weekend(x, e)); if (w >= 0) { const x = out[w], [a, b] = [x, e].sort((p, q) => p.start.localeCompare(q.start)); out[w] = { ...x, start: a.start, end: `${dayKey(b.start)}T23:59:00+05:30`, flags: [...new Set([...(x.flags ?? []), `One list gives ${f.day(a.start)} ${f.mon(a.start)} and another ${f.day(b.start)} ${f.mon(b.start)}. It may use both days, so check before you plan.`])], sources: [...x.sources, ...e.sources].filter((s, k, all) => all.findIndex((q) => plainUrl(q.url) === plainUrl(s.url)) === k) }; continue; }
    const same = out.findIndex((x) => dayKey(x.start) !== dayKey(e.start) && (edition(x, e) || onePage(x, e))), i = same >= 0 ? same : (!YEARLY.test(e.title) || rare(e.title) < 2) && !soldRun(e, out) ? -1 : out.findIndex((x) => { const gap = Math.abs(+new Date(dayKey(x.start)) - +new Date(dayKey(e.start))) / 864e5; return gap >= 3 && gap < 80 && !otherRace(x, e) && (!yearOf(x) || !yearOf(e) || yearOf(x) === yearOf(e)) && (equal(x.title, e.title) >= .99 || longer(x, e)) && (vague(x) || vague(e) || oneHall(x, e) || (!!x.area && x.area === e.area)); });
    if (i < 0) { out.push(e); continue; } const x0 = out[i], fits = (v: Event) => dayKey(v.start).startsWith(yearOf(v) ?? "-"), swap = !!yearOf(x0) && !fits(x0) && fits(e), [x, y] = swap ? [{ ...x0, start: e.start, end: e.end, timeUnknown: e.timeUnknown, id: e.id }, x0] : [x0, e], day = (d: string) => `${Number(dayKey(d).slice(8))} ${f.mon(d)}`;
    out[i] = { ...x, flags: [...new Set([...(x.flags ?? []), `Another page gives a different date: ${day(y.start)}. Check before you plan.`])], sources: [...x.sources, ...e.sources].filter((s, k, all) => all.findIndex((q) => plainUrl(q.url) === plainUrl(s.url)) === k) };
  } return out;
}
/** Two gatherings with one name on one day get their area added to the id, so saving one never saves the other. */
function ownIds(list: Event[]) {
  const n = new Map<string, number>(), slug = (t: string) => plain(t).replace(/ /g, "-").slice(0, 18).replace(/-$/, ""), used = new Set<string>(); for (const e of list) n.set(e.id, (n.get(e.id) ?? 0) + 1);
  return list.map((e) => { let id = n.get(e.id)! > 1 ? `${e.id}-${slug(e.area ?? e.venue) || "x"}` : e.id; for (let i = 2; used.has(id); i++) id = `${id.replace(/-\d$/, "")}-${i}`; used.add(id); return id === e.id ? e : { ...e, id }; });
}
/** The same gathering sold under many names at one place, time and price is shown once, with a warning. */
function repeats(list: Event[]) {
  const groups = Map.groupBy(list, (e) => (e.timeUnknown || !e.price.min ? e.id : `${e.start}|${e.price.min}|${e.venue.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14)}`)), out: Event[] = [];
  for (const g of groups.values()) { /* one hall can't hold two shows at once, so two pages of its own site are one show */ if (g.length === 2 && /theatre|auditorium|\bhall\b/i.test(g[0].venue) && g[0].venue === g[1].venue && g.every((e) => e.sources[0].kind === "official" && e.sources[0].name === g[0].sources[0].name && !typedIn(e))) { const [a, b] = [...g].sort((x, y) => Number(/\bseason\b|\bseries\b/i.test(x.title)) - Number(/\bseason\b|\bseries\b/i.test(y.title)) || rank(y) - rank(x)); out.push({ ...a, sources: [...a.sources, ...b.sources] }); continue; } if (g.length < 3) { out.push(...g); continue; } const [top, ...rest] = g.sort((a, b) => rank(b) - rank(a)); out.push({ ...top, flags: [...(top.flags ?? []), `This gathering is sold under ${g.length} names at the same place, time and price. Read the page closely before you pay.`], sources: [...top.sources, ...rest.flatMap((x) => x.sources)] }); }
  return out;
}
