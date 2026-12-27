// The small rules the app itself uses: drawings, contests, new sections, getaways and learned pins.
import test from "node:test"; import assert from "node:assert/strict";
import { brief, kindOf, sayOf, weakLine } from "../src/lib/kind.ts"; import { newKinds } from "../src/lib/kinds.ts"; import { awayOf, inReach } from "../scan/places.ts"; import { learn, sharpen, venueKey } from "../scan/pins.ts"; import { sort } from "../scan/sort.ts"; import { boxStory } from "../scan/sites/pages.ts"; import type { Event } from "../src/lib/types.ts";
const e = (title: string, section: Event["section"], more: Partial<Event> = {}) => ({ title, section, tags: [], line: "", venue: "Prithvi Theatre", area: "Juhu", organiser: { name: "A" }, firstSeen: "2026-12-20T10:00:00+05:30", id: title, ...more }) as unknown as Event;

test("a drawing follows the title first, then the summary, then the section", () => {
  assert.equal(kindOf(e("Sunday Long Run", "run")), "shoe"); assert.equal(kindOf(e("Mumbai Unity Marathon", "run")), "arch"); assert.equal(kindOf(e("Aadrai Jungle Trek", "outdoors")), "peak");
  assert.equal(kindOf(e("Rangbaaz Productions: Jungle Book 2", "culture")), "masks"); assert.equal(kindOf(e("Peter Cat Recording Co.", "culture")), "guitar"); assert.equal(kindOf(e("Welcome to the Jungle: NYE 2026", "after-dark")), "midnight");
  assert.equal(kindOf(e("Aakhri Khat", "culture", { line: "Get ready for a night of poetry and stories.", tags: ["food"] })), "mic"); assert.equal(kindOf(e("Genvision, IIT Bombay", "campus", { tags: ["food", "art"] })), "horn");
});
test("a plain summary never claims more than the page gave", () => { assert.equal(sayOf(e("Maratha X", "play", { venue: "Not stated", area: "Kharghar" })), "A sports event in Kharghar"); assert.equal(sayOf(e("Sunday Long Run", "run", { venue: "NCPA Entry Gate", area: "Nariman Point" })), "A group run from NCPA Entry Gate, Nariman Point"); assert.ok(weakLine({ line: "₹499 onwards", venue: "x", title: "y" })); assert.ok(!weakLine({ line: "Three new plays by young writers, back to back.", venue: "x", title: "y" })); });
test("a new section needs five different plans from three organisers", () => {
  const plans = (n: number, by: number) => Array.from({ length: n }, (_, i) => e(`Falconry evening ${"abcdefgh"[i]}${"abcdefgh"[i]}`, "wild", { organiser: { name: `Org ${i % by}` } as Event["organiser"] })), t = new Date("2026-12-25T12:00:00+05:30");
  assert.equal(newKinds(plans(5, 3), t)[0]?.tag, "falconry"); assert.equal(newKinds(plans(4, 3), t).length, 0); assert.equal(newKinds(plans(6, 1), t).length, 0); assert.equal(newKinds(Array.from({ length: 6 }, (_, i) => e(`Midnight party ${"abcdef"[i]}`, "after-dark", { organiser: { name: `O${i}` } as Event["organiser"] })), t).length, 0);
});
test("weekend places are in reach, other cities are not", () => { assert.equal(awayOf("Garbett Plateau Trek near Matheran"), "Matheran"); assert.equal(awayOf("Sunday run"), undefined); assert.ok(inReach([18.98, 73.27])); assert.ok(!inReach([18.52, 73.86])); assert.ok(!inReach([28.6, 77.2])); });
test("an exact pin teaches the same venue elsewhere, an area pin never does", () => {
  const ROUGH = "The map pin shows the area, not the exact spot.", a = e("Gig one", "after-dark", { venue: "The Finch", area: "Saki Naka", at: [19.1045, 72.8901], start: "2026-12-27T20:00:00+05:30" }), b = e("Gig two", "after-dark", { venue: "The Finch", area: "Saki Naka", at: [19.0999, 72.8888], flags: [ROUGH], start: "2026-12-28T20:00:00+05:30" }), book = {};
  learn([b], book, "2026-12-25"); assert.equal(Object.keys(book).length, 0); learn([a, b], book, "2026-12-25"); assert.ok(venueKey("The Finch", "Saki Naka")! in book); sharpen([a, b], book); assert.deepEqual(b.at, a.at); assert.ok(!b.flags?.includes(ROUGH));
});
test("sections", () => { assert.equal(sort("Lakehouse Build Workshop, Mumbai", "How do you get data out of a production database").section, "build"); assert.equal(sort("Mahakaal: The Play", "Before time drew its first breath, death learned its name").section, "culture"); assert.equal(sort("IITB Math Olympiad 2027 Presented by Jane Street", "").section, "campus"); });

import { diary, freeDays, streak, tasteOf, warnings } from "../src/lib/diary.ts"; import { entry, isSpread, live, price, priceLines, priceShort, score } from "../src/lib/rules.ts"; import type { Contest, Me } from "../src/lib/types.ts";
import { alsoOn, dates, once } from "../src/lib/series.ts"; import { daysSpan } from "../src/lib/time.ts";
const ME: Me = { born: "2007-01-01", college: { name: "College", at: [19.13, 72.9] }, home: { name: "Home", at: [19.23, 72.85] }, interests: [], busy: [{ from: "2027-01-11", to: "2027-01-15", what: "Exams" }], quiet: { from: 23, to: 7 } };
const ev = (id: string, start: string, end: string | null, more: Partial<Event> = {}) => ({ ...e(id, "culture"), id, start: `${start}:00+05:30`, end: end ? `${end}:00+05:30` : null, at: [19.1, 72.9], price: { min: 0 }, age: { min: 18 }, status: "on", dateStatus: "Confirmed", sources: [], ...more }) as Event, T = new Date("2026-12-25T12:00:00+05:30");
test("clashes: overlapping plans, tight travel, exams and plans with no time", () => {
  const a = ev("A", "2026-12-27T18:00", "2026-12-27T20:00"), b = ev("B", "2026-12-27T19:00", null), far = ev("Far", "2026-12-27T20:30", "2026-12-27T22:00", { at: [18.93, 72.83] }), near = ev("Near", "2026-12-27T20:30", "2026-12-27T22:00", { at: [19.101, 72.901] }), exam = ev("Exam week gig", "2027-01-12T19:00", null), loose = ev("Loose", "2026-12-27T00:00", null, { timeUnknown: true }), month = ev("Show", "2026-12-20T10:00", "2027-01-20T20:00");
  assert.match(warnings(a, [a, b], ME)[0], /^Clashes with B, 7:00 PM to about 9:30 PM/); assert.match(warnings(far, [a, far], ME)[0], /^Only 30 minutes after A ends, and it's 2\d.km away/); assert.deepEqual(warnings(near, [a, near], ME), []); assert.deepEqual(warnings(exam, [exam], ME), ["Falls in your exams."]);
  assert.match(warnings(a, [loose], ME)[0], /that one has no time yet/); assert.deepEqual(warnings(a, [month], ME), []); assert.equal(diary([a, b].map((x) => ({ id: x.id, status: "saved" as const, event: x })), [], [], ME, T).clashes, 1);
});
test("the diary puts plans, finals, deadlines and past events where they belong", () => {
  const c = { id: "c1", name: "Case Cup", regClose: "2026-12-30T23:59:00+05:30", final: { text: "At IIM Mumbai", start: "2027-01-09T10:00:00+05:30" }, submit: null } as unknown as Contest, D = diary([{ id: "x", status: "saved", event: ev("X", "2027-01-09T10:00", null, { regClose: "2027-01-02T18:00:00+05:30" }) }, { id: "old", status: "registered", event: ev("Old", "2026-12-23T19:00", null) }, { id: "went", status: "attended", event: ev("Went", "2026-12-20T19:00", null) }], [{ id: "c1", stage: "Interested", name: "Case Cup", regClose: c.regClose }], [c], ME, T);
  assert.deepEqual(D.days.map(([d]) => d), ["2027-01-09", "2027-01-11"]); assert.deepEqual(D.due.map((d) => d.title), ["Case Cup", "X"]); assert.deepEqual(D.asked.map((p) => p.id), ["old"]); assert.equal(D.days[0][1].find((s) => s.kind === "final")!.warn[0], "Same day as X.");
});
test("free weekend days skip taken days and events you can't enter", () => { const list = [ev("Sat", "2026-12-26T19:00", null), ev("Sun 21+", "2026-12-27T19:00", null, { age: { min: 21 } }), ev("Next", "2027-01-02T19:00", null)]; assert.deepEqual(freeDays([], list, ME, T).map((x) => x.event.title), ["Sat", "Next"]); assert.deepEqual(freeDays(["2026-12-26"], list, ME, T).map((x) => x.event.title), ["Next"]); });
test("streaks count weeks from Monday to Sunday, and this week can still be saved", () => { assert.equal(streak(["2026-12-22", "2026-12-20", "2026-12-08"], T), 3); assert.equal(streak(["2026-12-20", "2026-12-08"], T), 2); assert.equal(streak(["2026-12-10"], T), 0); assert.equal(streak([], T), 0); });
test("your own rating changes the organiser's part of the score, and price still doesn't", () => {
  const x = ev("Gig", "2026-12-27T19:00", null, { organiser: { name: "Good Folks" }, crowd: { organiser: { value: 0.5, because: "" }, curation: { value: 0.5, because: "" }, venue: { value: 0.5, because: "" }, meet: { value: 0.5, because: "" } } }), base = score(x, ME).total!, up = score(x, { ...ME, taste: tasteOf([{ crowd: 5, vibe: 5, again: true, organiser: "good folks!" }]) }), down = score(x, { ...ME, taste: tasteOf([{ crowd: 1, vibe: 1, again: false, organiser: "Good Folks" }]) });
  assert.ok(up.total! > base && base > down.total!); assert.match(up.parts[0].because, /you rated them 5 of 5/); assert.match(down.warning!, /didn't enjoy/); assert.equal(score({ ...x, price: { min: 5000 } }, ME).total, base);
});
test("a camp that runs on six days is one card with its other dates", () => {
  const camp = (d: string, o = {}) => ({ id: `c-${d}`, title: "Pawna Lake Camping near Lonavala", start: `${d}T15:00:00+05:30`, end: null, area: "Lonavala", venue: "Pawna", ...o }) as unknown as Event, l = [camp("2026-12-26"), camp("2026-12-27"), camp("2026-12-28")];
  assert.deepEqual(once(l).map((e) => e.id), ["c-2026-12-26"]); assert.equal(alsoOn(l[0], l), "Also on 27 and 28 December"); assert.equal(alsoOn(l[2], l), "", "earlier dates aren't news");
  const two = [camp("2026-12-30"), camp("2026-12-31", { title: "Pawna Lake Camping near Lonavala 2027" }), camp("2027-01-02")]; assert.equal(alsoOn(two[0], two), "Also on 31 December and 2 January"); const many = ["26", "27", "28", "29", "30", "31"].map((d) => camp(`2026-12-${d}`)); assert.equal(alsoOn(many[0], many), "Also on 5 more dates");
  assert.equal(once([camp("2026-12-31", { area: "Powai" }), camp("2026-12-31", { area: "Malad" })]).length, 2, "one name in two places is two plans"); assert.equal(once([camp("2026-12-26", { end: "2027-01-09T23:59:00+05:30" }), camp("2026-12-27", { end: "2027-01-09T23:59:00+05:30" })]).length, 2, "long exhibitions are left alone"); assert.deepEqual(dates(l[1], l).map((e) => e.id), ["c-2026-12-26", "c-2026-12-27", "c-2026-12-28"]);
});
test("a summary is about the event, not a review, a date or a menu link", () => {
  for (const line of ["JVPD Grounds 13th,14th,15th,16th Jan 2027 JVPD Grounds 13th,14th JVPD Grounds 13th,14th…", "« Freestyle Skate-Karting State Championship", "Sat, 26 Dec – Thu, 31 Dec, Multiple slots Such a fun and unique experience!", "Had an amazing day at Rocksport, Yeoor Hills, Thane!", "Who is a Mumbaikar? Google says one who is born in Mumbai", "14 January 2027 | 7:00 pm Rs."]) assert.ok(weakLine({ line, venue: "X", title: "Y" }), line);
  for (const line of ["A long run with Coach Sukanto starts at NCPA.", "Witness an exciting ODI clash as India take on Zimbabwe.", "Sunday brunch with live jazz by the sea."]) assert.ok(!weakLine({ line, venue: "X", title: "Y" }), line);
});
test("an event for women only says so and never says you can go", () => {
  const x = { start: "2027-01-10T18:00:00+05:30", age: { min: 18, text: "18 and over" }, tags: ["women-only"] }; assert.equal(entry(x, "2000-01-01").key, "check"); assert.match(entry(x, "2000-01-01").detail, /women only/); assert.equal(entry({ ...x, tags: [] }, "2000-01-01").key, "go"); assert.equal(entry({ ...x, age: { min: 21, text: "21+" } }, "2010-01-01").key, "no");
});
test("a cancelled plan leaves the wall, and one that is over does too", () => { const at = (status: string, start = "2027-01-10T20:00:00+05:30") => ({ id: status, title: "A show", start, end: null, status, section: "culture", tags: [], venue: "NCPA", price: { min: null } }) as unknown as Event; assert.deepEqual(live([at("on"), at("cancelled"), at("changed"), at("on", "2026-12-01T20:00:00+05:30")], new Date("2026-12-26T12:00:00+05:30")).map((e) => e.status), ["on", "changed"]); });
test("the College sign takes a side with no flag on it, and hides when it would be cut off", async () => {
  const { freeSide } = await import("../src/ui/mapstyle.ts"), size: [number, number] = [92, 30], sheet: [number, number] = [360, 500], flag = (x: number, y: number): [number, number, number, number] => [x - 24, y - 54, x + 24, y + 2];
  assert.equal(freeSide({ x: 180, y: 250 }, size, [], sheet).side, "up"); assert.equal(freeSide({ x: 180, y: 250 }, size, [flag(190, 245)], sheet).side, "down"); assert.equal(freeSide({ x: 180, y: 250 }, size, [], sheet).lost, 0);
  assert.ok(freeSide({ x: 340, y: 480 }, size, [[298, 370, 360, 500]], sheet, [298, 370, 360, 500]).lost > .2);
});
test("a fest shows all its days, and a night trek stays one outing", () => {
  const e = (start: string, end: string | null, section = "campus", timeUnknown = false) => ({ start: `${start}:00+05:30`, end: end && `${end}:00+05:30`, section, timeUnknown }) as never;
  assert.equal(isSpread(e("2027-01-13T00:00", "2027-01-16T23:59", "campus", true)), true); assert.equal(isSpread(e("2027-01-23T14:00", "2027-01-24T23:59", "culture")), true); assert.equal(isSpread(e("2026-12-26T20:30", "2026-12-27T16:30", "outdoors")), false);
  assert.equal(isSpread(e("2026-12-31T20:00", "2027-01-01T04:00", "after-dark")), false); assert.equal(isSpread(e("2026-12-31T15:00", "2027-01-02T03:00", "outdoors")), false); assert.equal(isSpread(e("2026-12-30T13:00", "2027-01-02T13:00", "outdoors")), true); assert.equal(isSpread(e("2027-01-30T00:00", "2027-02-07T23:59", "culture", true)), false, "a long run says Until"); assert.equal(isSpread(e("2027-01-10T18:00", null)), false);
  assert.equal(daysSpan("2027-01-13T00:00:00+05:30", "2027-01-16T23:59:00+05:30"), "13 to 16 Jan"); assert.equal(daysSpan("2027-01-23T14:00:00+05:30", "2027-01-24T23:59:00+05:30"), "23 and 24 Jan"); assert.equal(daysSpan("2026-12-30T13:00:00+05:30", "2027-01-02T13:00:00+05:30"), "30 Dec to 2 Jan");
});
test("the line under a name says something new", () => {
  const b = (title: string, line: string, venue: string, area = "Khar", section: Event["section"] = "culture") => brief({ title, line, venue, area, section } as unknown as Event);
  assert.equal(b("Namaste Trump: A Comedy Show by A Roy", "Namaste Trump is a comedy show by A Roy at Khar Comedy Club on Linking Road, Khar West, Mumbai.", "Khar Comedy Club"), "A comedy show by A Roy");
  assert.equal(b("Halwa by B Sen", "Halwa by B Sen is scheduled at Balgandharva Auditorium in Bandra West, Mumbai on 2 January 2027.", "Balgandharva Auditorium", "Bandra"), "");
  assert.equal(b("Alibaug Beach Camping", "Alibaug Beach Camping | Rs 1199 per person Famous among beach lovers for its calm water", "Alibaug", "Alibaug", "outdoors"), "Famous among beach lovers for its calm water");
  assert.equal(b("Rajmachi Fort Trek and Camping near Lonavala", "Rajmachi Fort Trek and Camping near Lonavala Rajmachi Fort is one of the best known forts here.", "Rajmachi", "Lonavala", "outdoors"), "Rajmachi Fort is one of the best known forts here.");
  assert.equal(b("New Year Camp", "A bus trip to Alibaug for two days. The pick-up is at Pritam Hotel, Dadar.", "Pritam Hotel", "Dadar", "outdoors"), "A bus trip to Alibaug for two days. The pick-up is at Pritam Hotel, Dadar.", "never leaves half a sentence");
  assert.equal(b("Bandra Stories", "A night of stories about growing up in Bandra", "Bandra Base", "Bandra"), "A night of stories about growing up in Bandra", "a place can be the subject");
  assert.equal(b("The Dutch Tour", "", "Dome", "Worli"), "");
});
test("a comedian at a comedy club isn't a concert, and a race with paid distances is a race", () => {
  assert.equal(sayOf(e("Rahul Sen Live", "culture", { venue: "Khar Comedy Club", area: "Khar" })), "A comedy show at Khar Comedy Club"); assert.equal(kindOf(e("Rahul Sen Live", "culture", { venue: "Khar Comedy Club" })), "mic"); assert.equal(kindOf(e("Kishore Kumar songs live", "culture", { venue: "Khar Comedy Club" })), "guitar");
  assert.equal(sayOf(e("Caferati at Prithvi", "culture")), "A poetry and spoken-word evening at Prithvi Theatre, Juhu"); assert.equal(sayOf(e("Storytelling@Prithvi", "culture")), "A storytelling show at Prithvi Theatre, Juhu");
  const tiers = [{ name: "5 km Timed Run", price: 500 }, { name: "10 km Timed Run", price: 900 }]; assert.equal(sayOf(e("Neon Run", "run", { venue: "Upvan Lake", area: "Thane", price: { min: 500, max: 900, tiers }, details: { gets: ["Medal", "T-shirt", "Race bib", "Food after the run"] } })), "Run 5 or 10 km, with a T-shirt, a medal and food at the end"); assert.equal(sayOf(e("City Walkathon", "run", { venue: "Upvan Lake", area: "Thane", price: { min: 500, max: 900, tiers } })), "Walk 5 or 10 km"); assert.equal(sayOf(e("Adventure Picnic at Rocksport", "outdoors", { venue: "Yeoor", area: "Thane" })).includes("startup"), false); assert.equal(sayOf(e("Illustrated Talks on Western Classical Music", "culture", { venue: "NCPA Library", area: "Nariman Point" })), "A talk at NCPA Library, Nariman Point"); assert.equal(sayOf(e("Coffee Run", "run", { venue: "Upvan Lake", area: "Thane", price: { min: null, max: null } })), "A group run from Upvan Lake, Thane");
  assert.equal(sayOf(e("The Last Hours", "after-dark", { venue: "All Saints", area: "Khar", start: "2026-12-31T21:00:00+05:30" })), "A New Year's Eve party at All Saints, Khar");
});
test("a price that only women pay is named as that", () => {
  const p = (tiers: [string, number][], min: number, max?: number) => ({ price: { min, max, tiers: tiers.map(([name, price]) => ({ name, price })) } });
  const a = p([["Early Bird | Couple", 4000], ["Early Bird | Male", 3000], ["Early Bird | Female", 2000]], 2000, 4000); assert.equal(price(a), "₹2,000 for women, ₹3,000 for men"); assert.equal(priceShort(a), "₹2,000–3,000");
  assert.equal(price(p([["Female Entry Cover", 499], ["Couple Entry Cover", 999], ["Table for 4 pax", 12000]], 499, 12000)), "₹499 for women, ₹999 for a couple"); assert.equal(price(p([["Female Stag", 299], ["Male Stag", 499], ["VIP", 7080]], 299, 7080)), "₹299 for women, ₹499 for men");
  assert.equal(price(p([["Female", 900], ["General", 500]], 500, 900)), "₹500 to ₹900", "anyone can buy the cheaper one"); assert.equal(price(p([["Male", 500], ["Female", 500]], 500)), "₹500"); assert.equal(price(p([["Regular Ticket", 350]], 350, 350)), "₹350"); assert.equal(priceShort(p([["Women's run 5K", 599], ["Open 5K", 599]], 599)), "₹599");
});
test("two prices fit the corner of a card, and an address is never the description", () => {
  const p = { price: { min: 1000, max: 3000, tiers: [{ name: "Male Full Cover", price: 3000 }, { name: "Female Full Cover", price: 1000 }] } }; assert.deepEqual(priceLines(p), ["₹1,000 women", "₹3,000 men"]); assert.deepEqual(priceLines({ price: { min: 350, max: null } }), ["₹350"]);
  const w = (line: string) => weakLine({ line, venue: "antiSOCIAL", title: "Killatk Live" });
  for (const l of ["Mathuradas Mill Compound, 242, Lower Parel Mumbai, Maharashtra", "Church Ave, near Khar Subway, Khar, Ram Krishna Nagar, Santacruz (West), Mumbai, Maharashtra 400052, India", "Bandra West, Mumbai", "Please keep your ticket QR code ready for check-in at the venue.", "27 Dec 2026 - 27 Dec 202608:00 PM Onwards."]) assert.equal(w(l), true, l);
  for (const l of ["A two-hour tribute to Queen and Led Zeppelin, live in Mumbai", "Join a guided walk through Dharavi, Mumbai", "Six bands, two stages and the best of indie India"]) assert.equal(w(l), false, l);
  assert.notEqual(kindOf(e("Killatk Live", "after-dark")), "fort"); assert.equal(kindOf(e("Trek to Killa Arnala", "outdoors")), "fort");
});
test("a Skillbox page's story leaves out its date box and its address", () => {
  const page = ["## Killatk Live", "When", "27 Dec 2026 - 27 Dec 202608:00 PM Onwards", "Where", "antiSOCIALMumbai", "Tickets", "INR 1099 – 1999", "Book NowAdd to calendar", "Share", "## Description", "Sonic Squad anniversary party", "Psy Trance Music", "antiSOCIAL", "Mathuradas Mill Compound, 242, Lower Parel Mumbai, Maharashtra", "Get Directions", "View on map", "## TERMS & CONDITIONS"];
  assert.deepEqual(boxStory(page), ["## Killatk Live", "Sonic Squad anniversary party", "Psy Trance Music", "## TERMS & CONDITIONS"]); assert.deepEqual(boxStory(["## A talk", "When they came home, nothing was left."]), ["## A talk", "When they came home, nothing was left."]);
});
test("every screen can be opened on an iPhone, from the bottom bar or from More", async () => {
  const { MENU, MORE } = await import("../src/ui/menu.ts"), { readFileSync } = await import("node:fs"), at = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  const open = at("next.config.ts").match(/:screen\(([^)]+)\)/)![1].split("|"), below = ["event", "world", "contest", "fest", "trip", "stamps", "login", "more"]; // each of these opens from another screen
  assert.deepEqual(open.filter((x) => !below.includes(x)).sort(), [...MENU, ...MORE].map(([, to]) => to.slice(1)).filter(Boolean).sort());
  assert.match(at("src/ui/bits.tsx"), /href="\/more"/); assert.match(at("src/ui/app.tsx"), /MENU\.map/); assert.match(at("src/ui/pages/more.tsx"), /MORE/);
});
