import { test } from "node:test"; import assert from "node:assert/strict"; import { eligibility, kindOf, matchesOf, onGround, whereOf } from "../scan/contest.ts"; import { instOf } from "../scan/sites/unstop.ts";
const UG = ["Undergraduate", "Postgraduate", "Engineering Students", "Management", "Arts, Commerce, Sciences & Others"], el = (L: string[], form = UG, g?: string[]) => eligibility(L, form, g).eligible;
test("MBA-only contests are hidden, with the reason", () => {
  const r = eligibility(["## Eligibility", "Only for full-time MBA or PGDM students of recognised B-schools."], ["Postgraduate", "Management"]); assert.equal(r.eligible, "no"); assert.match(r.ruleNote!, /MBA/);
  assert.equal(el(["Eligibility: Open to MBA students only"]), "no"); assert.equal(el(["## Eligibility", "Students currently enrolled in a two-year PGDM programme"]), "no");
});
test("open to every student means you can enter", () => {
  assert.equal(el(["## Eligibility", "Open to undergraduate and postgraduate students from any recognised college across India."]), "yes"); assert.equal(el(["Eligibility: Students from all disciplines"]), "yes"); assert.equal(el(["## Eligibility", "Open to all college students"], ["All"]), "yes");
});
test("unclear rules say check, never yes", () => {
  assert.equal(el(["## Eligibility", "Students of any engineering college/Institute"], ["All"]), "check"); assert.equal(el([], UG), "check"); assert.equal(el(["## Eligibility", "Open to all students"], ["Engineering Students", "Undergraduate"]), "check"); assert.equal(el(["## Eligibility", "Open to all undergraduates"], UG, ["F"]), "check");
});
test("engineering-only forms are hidden", () => assert.equal(el(["## Eligibility", "B.Tech students"], ["Engineering Students", "Undergraduate"]), "no"));
test("institutes are recognised", () => {
  for (const [n, k] of [["Indian Institute of Technology (IIT), Madras", "iitm"], ["Indian Institute of Management (IIM), Rohtak", "iimr"], ["Indian Institute of Technology, Banaras Hindu University (IIT - BHU)", "iitbhu"], ["Indian Institute of Management (IIM), Kozhikode - Kochi Campus", "iimk"], ["Indian Institute of Technology (IIT), Indore", "iiti"], ["Indian Institute of Management (IIM), Indore", "iimi"], ["IIT ROORKEE", "iitr"]] as const) assert.equal(instOf(n), k, n);
  assert.equal(instOf("Indian Institute of Information Technology, Pune"), null); assert.equal(instOf("Thakur College"), null);
});
test("kind and course match", () => { assert.equal(kindOf("Quant Quiz", ""), "Quiz"); assert.equal(kindOf("Battle of Traders", ""), "Trading"); assert.deepEqual(matchesOf("Quantalytics", "Use Python and statistics. Python notebooks and statistics count."), ["statistics", "Python"]); });
test("the day on campus is the campus round, not an online test before it", () => {
  assert.equal(whereOf("Advanced Financial Aptitude Challenge", "A harder test. 150 teams advance to the offline competition.", "App\\Models\\AssessmentRound\\AssessmentRound", "hybrid"), "Online"); assert.equal(whereOf("Startup Jury (Online)", "Pitch to the jury", "App\\Model\\OfflineRound", "hybrid"), "Online"); assert.equal(whereOf("Campus Round (Finale)", "", "App\\Model\\OfflineRound", "hybrid"), "On campus"); assert.equal(whereOf("Round 2", "Held in person at the venue.", "", "hybrid"), "On campus"); assert.equal(whereOf("Grand Finale", "Six teams pitch.", "", "offline"), "On campus"); assert.equal(whereOf("Live mentorship", "", "", "hybrid"), "Not stated");
  const r = (title: string, s: string, e: string, type = "App\\Model\\OfflineRound") => ({ entity_type: type, details: [{ title, start_date: s, end_date: e, display_text: "" }] }), c = { region: "hybrid", rounds: [r("Video Submission", "2027-01-15T23:59:00+05:30", "2027-01-20T23:59:00+05:30"), r("On Campus Debate", "2027-02-11T09:00:00+05:30", "2027-02-11T18:00:00+05:30"), r("Offline Final", "2027-02-12T09:00:00+05:30", "2027-02-12T14:00:00+05:30")] };
  assert.deepEqual(onGround(c, new Date("2026-12-26T12:00:00+05:30")), { start: "2027-02-11T09:00:00+05:30", end: "2027-02-12T14:00:00+05:30" }); assert.equal(onGround({ region: "online", rounds: [r("Quiz", "2027-01-15T10:00:00+05:30", "2027-01-15T11:00:00+05:30")] }, new Date("2026-12-26T12:00:00+05:30")), null);
});
