// Mumbai college fests: read from yearly calendars, shown in Campus and Radar once, and never dated from an old notice.
import { test } from "node:test"; import assert from "node:assert/strict";
import { fromCalendar } from "../scan/sites/calendars.ts"; import { fromRadar } from "../scan/sites/festradar.ts"; import { festDates } from "../scan/sites/fests.ts"; import { onSite } from "../scan/sites/auto.ts"; import { build, tidyTitle } from "../scan/build.ts"; import { findDates, isDeadline, stale } from "../scan/dates.ts"; import { merge } from "../scan/merge.ts";
import { around, festWhen, later, onCampus, pageOf } from "../src/lib/campus.ts"; import type { Contest, Event, Fest } from "../src/lib/types.ts";
const now = new Date("2026-12-25T12:00:00+05:30"), T = now.toISOString();
const fest = (o: Partial<Fest>): Fest => ({ id: "spit-oculus", name: "Oculus", inst: "spit", start: "2027-03-12", end: "2027-03-14", when: "12 to 14 March", status: "Confirmed", kind: "Technical and cultural", big: "Not announced", lineup: [], pass: "Not stated", how: "Not stated", idn: "Not stated", walkins: "Not stated", stay: "", sources: [], lastChecked: T, ...o });
const ev = (o: Record<string, unknown>) => build({ title: "Ignite Summit: India's Next Startups", start: "2027-01-08T10:00:00+05:30", url: "https://a.example/1", source: { name: "Unstop", kind: "seller" }, venue: "Kalsekar Technical Campus, New Panvel", ...o } as never, now)!;

test("a college calendar gives each fest its name, what it is and its days", () => {
  const got = fromCalendar(["January 2027", "11 | 8th –9th January 2027 | Daastan – festival of Department of History", "13 | 15th–16th January 2027 | Blitzkrieg - Annual Festival of Department of Mass", "Media", "14 | 18th January 2027 | E-Summit - Annual Festival of Entrepreneurship Cell", "26/1/2027 Tuesday | IMG – Jan Fest 2026–27", "26-Jan-27 | Republic Day and Marathon", "20 | 3rd March 2027 | Holi Festival", "5 | 18th –19th December 2026 | Fiestron- Annual Festival of Computer", "9 | 1st Feb 2027 | Exam form for Annual Fest"], now);
  assert.deepEqual(got.map((x) => [x.name, x.start, x.end ?? null]), [["Daastan", "2027-01-08", "2027-01-09"], ["Blitzkrieg", "2027-01-15", "2027-01-16"], ["E-Summit", "2027-01-18", null], ["IMG Jan Fest", "2027-01-26", null], ["Republic Day and Marathon", "2027-01-26", null]]); assert.equal(got[1].what, "Annual Festival of Department of Mass Media");
});
test("dated fests appear in Campus once, with their own page, and an expected one never gets a date", () => {
  const list = onCampus({ events: [], contests: [], fests: [fest({}), fest({ id: "x", name: "Malhar", inst: "xaviers", start: "2027-08-13", end: null, status: "Expected", when: "Expected mid-August" }), fest({ id: "s", name: "Saarang", inst: "iitm" })] });
  assert.deepEqual(list.map((e) => [e.title, pageOf(e), e.timeUnknown, e.price.min, e.age.min]), [["Oculus, SPIT", "/fest/spit-oculus", true, null, null]]); assert.equal(list[0].start, "2027-03-12T00:00:00+05:30");
  const own = ev({ title: "Oculus 2027 at SPIT", start: "2027-03-12T10:00:00+05:30", venue: "Sardar Patel Institute of Technology" }); assert.equal(onCampus({ events: [own], contests: [], fests: [fest({})] }).length, 0, "already in the list");
  const wait = later([fest({ id: "m", name: "Malhar", inst: "xaviers", start: "2027-08-13", status: "Expected", when: "Expected mid-August" }), fest({ id: "k", name: "Kaleidoscope", inst: "sophia", start: "2027-10-02", status: "Expected", when: "Expected August to October" })], new Date("2027-06-20T12:00:00+05:30")); assert.deepEqual(wait.map(around), ["Expected around August, date not announced", "Expected around August to October, date not announced"]);
  assert.deepEqual(later([fest({ id: "m", name: "Malhar", inst: "xaviers", start: "2027-08-13", status: "Expected", when: "Expected mid-August" })], now), [], "the app looks about four months ahead, so August waits its turn");
});
test("a contest final at IIT Bombay shows in Campus only when it is really held there", () => {
  const c = (where: string, o = {}) => ({ id: "c", name: "Codathon", inst: "iitb", url: "https://unstop.com/x-1", eligible: "yes", final: { text: "", start: "2027-01-16", exact: true }, rounds: [{ name: "Final", what: "", when: "", where }], sources: [], cost: "Free", ...o }) as unknown as Contest;
  assert.equal(onCampus({ events: [], fests: [], contests: [c("Online")] }).length, 0); const [e] = onCampus({ events: [], fests: [], contests: [c("On campus, IIT Bombay")] }); assert.equal(pageOf(e), "/contest/c"); assert.equal(onCampus({ events: [], fests: [], contests: [c("On campus", { eligible: "no" })] }).length, 0);
});
test("last year's notice never confirms this year's dates", () => {
  assert.equal(festDates(["TECHNOVANZA 2025-26", "27 February - 1 March"], "Technovanza", "2027-02-26", now), null); assert.equal(festDates(["Technovanza 2027", "27 February - 1 March"], "Technovanza", "2027-02-26", now)?.start, "2027-02-27");
});
test("a page nobody has touched for years gives no dates, and a last day to submit isn't the event", () => {
  assert.equal(stale("Robotics events\nThe last date is 30 January\ncopyright ©2010-2011. All rights reserved.", now), true); assert.equal(stale("© 2024 IIT Bombay\nFri, 08/01/2027 - 17:15", now), false); assert.equal(stale("No footer here", now), false);
  const t = "The last date for submission of solution is 30 January"; assert.equal(isDeadline(t, findDates(t, now)[0]), true);
});
test("a start and an end on two lines become one event", () => {
  const [d] = findDates("Fri, 08/01/2027 - 17:15\nto Fri, 08/01/2027 - 19:00\nVenue", now); assert.deepEqual([d.start, d.time, d.end, d.endTime], ["2027-01-08", "17:15", undefined, "19:00"]); const [x] = findDates("Sat, 09/01/2027 - 10:00 to Sun, 10/01/2027 - 18:00", now); assert.deepEqual([x.end, x.endTime], ["2027-01-10", "18:00"]);
  const [a] = findDates("9 January 2027, 6 PM. Next show 10 January 2027, 7 PM", now); assert.equal(a.end, undefined);
});
test("a hall on a college page is placed on that campus", () => {
  const raw = ev({ title: "Lecture on quantum physics", venue: "F.C. Kohli Auditorium, Department of Computer Science", source: { name: "IIT Bombay events and lectures", kind: "official" }, hint: "campus" }), e = onSite(raw, "iitb-events"); assert.match(e.venue, /^F\.C\. Kohli Auditorium.*IIT Bombay$/); assert.equal(e.inst, "iitb"); assert.equal(e.area, "Powai"); assert.ok(e.at);
  assert.equal(onSite(raw, "luma"), raw); assert.equal(ev({ title: "A recital", venue: "Tata Theatre, NCPA, Nariman Point" }).venue, "Tata Theatre, NCPA");
});
test("one site gives the whole run and another only the last day", () => {
  const run = ev({ start: "2026-12-20T00:00:00+05:30", end: "2027-01-09T23:59:00+05:30", timeUnknown: true, url: "https://b.example/9", source: { name: "Eventopia", kind: "listing" } }), day = ev({}); const [one, ...rest] = merge([run, day]); assert.equal(rest.length, 0); assert.equal(one.start, day.start);
  const festival = ev({ title: "Kala Ghoda Arts Festival", start: "2027-01-30T00:00:00+05:30", end: "2027-02-07T23:59:00+05:30", venue: "Kala Ghoda" }), show = ev({ title: "Kala Ghoda Arts Festival: Kathak by the steps", start: "2027-02-01T18:00:00+05:30", venue: "Kala Ghoda", url: "https://b.example/2", source: { name: "Other", kind: "seller" } }); assert.equal(merge([festival, show]).length, 2, "a show inside a festival stays separate");
});
test("FestRadar is second-hand, so its dates are only Reported, and only confirmed Mumbai rows count", () => {
  const row = { title: "DrupalAsia Connect India 2027", org: "Drupal India", city: "Mumbai", venue: "Mumbai", start: "2027-01-28", end: "2027-01-30", confirmed: true, website: "https://www.thedroptimes.com/node/72536", about: "A conference for developers", entry: "paid" }; const got = fromRadar([row, { ...row, title: "B", confirmed: false }, { ...row, title: "C", city: "Pune" }, { ...row, title: "D", website: "javascript:alert(1)", source: "http://10.0.0.1/" }], now) as Event[];
  assert.deepEqual(got.map((e) => [e.title, e.dateStatus, e.price.min]), [["DrupalAsia Connect India", "Reported", null]]);
});
test("quote marks inside a name keep their pair", () => { assert.equal(tidyTitle('Lecture on "The Near Quantum Future"'), 'Lecture on "The Near Quantum Future"'); assert.equal(tidyTitle('"Hello World"'), "Hello World"); assert.equal(tidyTitle("“Winter Bazaar” at Dome"), "Winter Bazaar at Dome"); });
test("fest dates are written one way", () => {
  assert.equal(festWhen(fest({ start: "2027-01-22", end: "2027-01-24", when: "22–24 Jan 2027" }), now), "22 to 24 January"); assert.equal(festWhen(fest({ start: "2027-01-30", end: "2027-02-02" }), now), "30 January to 2 February"); assert.equal(festWhen(fest({ start: "2027-03-12", end: null }), now), "12 March"); assert.equal(festWhen(fest({ start: "2027-12-15", end: "2027-12-18" }), now), "15 to 18 December 2027"); assert.equal(festWhen(fest({ status: "Expected", when: "Expected early Feb" }), now), "Around early Feb");
});
