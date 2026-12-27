import { test } from "node:test"; import assert from "node:assert/strict";
import { clock, closing, findDates, movedTo, pickDate } from "../scan/dates.ts";
const one = (s: string, pub = "2026-12-22T20:00:00+05:30") => { const [x] = findDates(s, pub); return x && [x.start, x.end, x.time, x.endTime].filter(Boolean).join(" "); };

test('"this Sunday" counts from the day the post was published', () => {
  assert.equal(one("Run with us this Sunday, 6 AM", "2026-12-15T09:00:00+05:30"), "2026-12-20 06:00");   // read a week later, still 20 December
  assert.equal(one("Run with us this Sunday, 6 AM", "2026-12-22T09:00:00+05:30"), "2026-12-27 06:00");
  assert.equal(one("This Sunday at 7am", "2026-12-20T05:00:00+05:30"), "2026-12-20 07:00");              // posted on Sunday morning
  assert.equal(pickDate("Join us this Sunday, 6 AM", "2026-12-15T09:00:00+05:30", "2026-12-22T09:00:00+05:30"), null); // so it's over, and dropped
});
test("next Sunday, tomorrow, tonight and this weekend", () => {
  assert.equal(one("Next Saturday 8 PM", "2026-12-22T09:00:00+05:30"), "2027-01-02 20:00");
  assert.equal(one("Tomorrow 7.30 pm at the lake"), "2026-12-23 19:30");
  assert.equal(one("Tonight from 9 PM"), "2026-12-22 21:00");
  assert.equal(one("Open this weekend", "2026-12-22T09:00:00+05:30"), "2026-12-26");
});
test("posters with no year", () => {
  assert.equal(one("Sunday, 10th January | 5:30 AM"), "2027-01-10 05:30");
  assert.equal(one("28 December, 6 pm onwards"), "2026-12-28 18:00");
  assert.equal(one("Jan 3", "2027-01-04T10:00:00+05:30"), "2027-01-03");                                 // a recap posted the day after
  assert.equal(findDates("Friday, 23 January", "2026-12-22T10:00:00+05:30")[0].mismatch, true);          // 23 January 2027 is a Saturday
});
test("days written as a list", () => {
  const one = (t: string) => { const d = findDates(t, "2026-12-25")[0]; return [d.start, d.end]; };
  assert.deepEqual(one("JVPD Grounds, 13th,14th,15th,16th Jan 2027"), ["2027-01-13", "2027-01-16"]);
  assert.deepEqual(one("Sat 30 & Sun 31 Jan 2027"), ["2027-01-30", "2027-01-31"]); assert.deepEqual(one("Saturday, 30th and Sunday, 31st January 2027"), ["2027-01-30", "2027-01-31"]); assert.deepEqual(one("30th & 31st January 2027"), ["2027-01-30", "2027-01-31"]);
  assert.deepEqual(one("30th and 31st January 2027"), ["2027-01-30", "2027-01-31"]);
  assert.deepEqual(one("Jan 13, 14, 15 & 16, 2027"), ["2027-01-13", "2027-01-16"]);
  assert.deepEqual(one("20, 21 and 22 February"), ["2027-02-20", "2027-02-22"]);
  assert.deepEqual(one("Jan 13, 2027"), ["2027-01-13", undefined]);
  assert.deepEqual(one("February 15, 2027 at 6 PM"), ["2027-02-15", undefined]);
});
test("ranges", () => {
  assert.equal(one("24-26 January 2027"), "2027-01-24 2027-01-26");
  assert.equal(one("24th, 25th & 26th Dec 2026"), "2026-12-24 2026-12-26");
  assert.equal(one("30 Dec 2026 to 2 Jan 2027"), "2026-12-30 2027-01-02");
  assert.equal(one("Dec 30 – Jan 2"), "2026-12-30 2027-01-02");
  assert.equal(one("January 8-10, 2027"), "2027-01-08 2027-01-10");
  assert.equal(one("28 Jan - 31 Jan"), "2027-01-28 2027-01-31");
});
test("other ways of writing a date", () => {
  assert.equal(one("Thu, 24 Dec, 8:30 PM"), "2026-12-24 20:30");
  assert.equal(one("24/01/2027 at 18:30"), "2027-01-24 18:30");
  assert.equal(one("2027-02-14"), "2027-02-14");
  assert.equal(one("Sat, Jan 9 '27, 10:15 AM - 1 PM"), "2027-01-09 10:15 13:00");
  assert.equal(one("Date: 31st of December, 6 to 9 PM"), "2026-12-31 18:00 21:00");
  assert.equal(one("7 PM, Friday 25 Dec"), "2026-12-25 19:00");
});
test("numbers that are not dates", () => {
  assert.equal(findDates("Prize pool 50,000. 24 teams. 10 km and 21 km. Call 98200 12345").length, 0);
  assert.deepEqual(clock("A 48 hrs hackathon").map((x) => x.t), []);
  assert.equal(findDates("May the best team win. Teams of 3 may 4 enter").filter((x) => x.start.slice(5, 7) !== "05").length, 0);
});
test("a usual weekly run is kept apart from a confirmed session", () => {
  const [x] = findDates("We meet every Sunday at 6 AM"); assert.equal(x.usual, true); assert.equal(pickDate("We meet every Sunday at 6 AM"), null);
});
test("rescheduled events use the new date", () => {
  assert.equal(movedTo("The 27 December ride has been rescheduled to 3 January, 10 PM", "2026-12-20T10:00:00+05:30")?.start, "2027-01-03");
  assert.equal(movedTo("Postponed! New date: 14 Feb 2027")?.start, "2027-02-14");
  assert.equal(movedTo("See you on 27 December"), null);
});
test("deadlines are not event dates", () => {
  assert.equal(pickDate("Registrations closing on 31 Dec, 2026. Race day 3 Jan 2027", "2026-12-22T10:00:00+05:30", "2026-12-22T10:00:00+05:30")?.start, "2027-01-03");
  assert.equal(closing("Registrations closing on 31 Dec, 2026", "2026-12-22T10:00:00+05:30"), "2026-12-31T23:59:00+05:30"); assert.equal(one("Fri, 25-Dec-2026 5:30 PM"), "2026-12-25 17:30");
});
test("a list of days is not one long event", () => {
  const say = (t: string) => findDates(t, "2026-12-26").map((d) => d.start.slice(5) + (d.end ? `..${d.end.slice(5)}` : "")).join(" ");
  // Jio World Drive writes a December market as three stretches. Read on 26 December, the third one is still on, so none of them is next year's.
  const spans = (t: string) => findDates(t, "2026-12-26T14:00:00+05:30").map((d) => `${d.start}/${d.end?.slice(8) ?? ""}${d.time ? ` ${d.time}` : ""}`).join(" "); assert.equal(spans("11th – 13th, 18th – 20th & 23rd – 27th December"), "2026-12-11/13 2026-12-18/20 2026-12-23/27"); assert.equal(spans("11th - 13th | 18th - 20th | 23rd - 27th Dec. 2026"), "2026-12-11/13 2026-12-18/20 2026-12-23/27"); assert.equal(spans("9-10, 16-17 and 23-24 January, 11 AM"), "2027-01-09/10 11:00 2027-01-16/17 11:00 2027-01-23/24 11:00"); assert.equal(spans("Ages 5-7, 10-12 January 2027"), "2027-01-10/12"); assert.equal(spans("5-7 January, 10-12 January"), "2027-01-05/07 2027-01-10/12");
  assert.equal(say("26 Dec, 01 Jan, 02 Jan, and more"), "12-26 01-01 01-02"); assert.equal(say("7, 14 and 21 Jan"), "01-07 01-14 01-21"); assert.equal(say("5th and 12th February, 6 pm"), "02-05 02-12"); assert.equal(say("Jan 5, Jan 12"), "01-05 01-12");
  assert.deepEqual(findDates("January 8 & January 15, 2027\n## Showtime\n20:00", "2026-12-26").map((d) => `${d.start} ${d.time} ${d.yearGiven}`), ["2027-01-08 20:00 true", "2027-01-15 20:00 true"]); assert.deepEqual(findDates("5th and 12th February, 6 pm", "2026-12-26").map((d) => d.time), ["18:00", "18:00"]); assert.deepEqual(findDates("24 Dec\n25 Dec, 6 pm", "2026-12-20").map((d) => d.time), [undefined, "18:00"]);
  assert.equal(say("31 Dec & 1 Jan"), "12-31..01-01"); assert.equal(say("24th & 25th Dec"), "12-24..12-25"); assert.equal(say("13th,14th,15th,16th Jan 2027"), "01-13..01-16"); assert.equal(say("30 Jan to 7 Feb"), "01-30..02-07"); assert.equal(say("26 Dec 26"), "12-26");
});
