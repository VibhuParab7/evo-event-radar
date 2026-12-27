import { test } from "node:test"; import assert from "node:assert/strict";
import { readAge, readDetails, readPrice, statusOf } from "../scan/read.ts"; import { textLines } from "../scan/text.ts";
const min = (s: string) => readAge(s).min;
test("age rules about entry", () => {
  assert.equal(min("Entry allowed for ages 21 and above"), 21); assert.equal(min("Entry allowed for all ages\nTickets required for ages 11 and above"), 0);
  assert.equal(min("Strictly 21+ only"), 21); assert.equal(min("Minimum age: 18 years"), 18); assert.equal(min("Age limit - 16+"), 16);
  assert.equal(min("You must be 18 years and above to take part."), 18); assert.equal(min("This is an 18+ event."), 18); assert.equal(min("College students aged 18 or above"), 18);
  assert.equal(min("Age Limit: 5 yrs & above"), 5);
});
test("lines that are not entry rules leave the age unknown", () => {
  assert.equal(min("Drinks will be served to guests aged 25+ with a valid ID"), null); assert.equal(min("Alcohol for 21 and above only"), null);
  assert.equal(min("50+ brands and 20+ artists"), null); assert.equal(min("Join 21 km and 10 km runners"), null); assert.equal(min("A fun night for everyone"), null); assert.equal(min("Over 20 events in 3 cities"), null);
});
test("the strictest entry rule wins", () => { assert.equal(min("All ages welcome for lunch.\nEntry after 9 PM: 21 years and above"), 21); });
test("prices ignore prize money", () => {
  assert.deepEqual(readPrice("Early bird ₹499, regular Rs. 1,299/-"), { min: 499, max: 1299 }); assert.deepEqual(readPrice("Tickets\n₹999 onwards"), { min: 999, max: 999, from: true }); assert.deepEqual(readPrice("Tickets start at ₹3,500."), { min: 3500, max: 3500, from: true }); assert.deepEqual(readPrice("₹499 onwards\nVIP ₹1,299"), { min: 499, max: 1299 }); assert.deepEqual(readPrice("Price: ₹599"), { min: 599, max: 599 }); assert.equal(readPrice("Win cash prizes worth ₹50,000. Free entry").min, 0); assert.equal(readPrice("See you there").min, null);
});
test("a description is sorted into a programme, what you get and what to bring", () => {
  const d = readDetails(textLines("An easy morning ride along the sea with people who like coffee.\n**Schedule**\n6:00 AM - Meet at Worli Sea Face\n6:30 AM – Ride starts\n8:00 AM: Coffee together\n**What you'll get**\n- A cycle and helmet\n- Snacks\n**What to bring**\n- Water bottle\n**Refund policy**\nNo refunds within 24 hours of the ride."));
  assert.equal(d.programme?.length, 3); assert.equal(d.programme?.[2].what, "Coffee together"); assert.deepEqual(d.gets, ["A cycle and helmet", "Snacks"]); assert.deepEqual(d.bring, ["Water bottle"]); assert.match(d.refund!, /No refunds/); assert.match(d.quote!, /easy morning ride/);
});
test("cancelled and sold out", () => { assert.equal(statusOf("This event has been cancelled."), "cancelled"); assert.equal(statusOf("If the event is cancelled you get a refund"), "on"); assert.equal(statusOf("SOLD OUT"), "sold-out"); assert.equal(statusOf("Free cancellation policy"), "on"); });
test("lists of prices, member ages and age suitability", () => {
  assert.deepEqual(readPrice("Rs. 2,499, 1,999, 1,499 & 999/- (Inclusive of GST)"), { min: 999, max: 2499 }); assert.equal(readPrice("Rs. 1999+ GST").min, 1999);
  assert.equal(min("Open to members 25 and over."), 25); assert.equal(min("Suitable for ages 7+"), 7);
});
test("a site's menu isn't what you get, and a moving banner is read once", () => {
  const a = readDetails(["- About", "- Intercity", "- Events", "- Archive", "- Core TeamWeb Team", "- Sponsors", "- Contact", "JVPD Grounds 13th,14th,15th,16th Jan 2027 JVPD Grounds 13th,14th,15th,16th Jan 2027 JVPD Grounds 13th,14th,15th,16th Jan 2027"]);
  assert.equal(a.gets, undefined); assert.equal(a.quote, "JVPD Grounds 13th,14th,15th,16th Jan 2027");
  const b = readDetails(["- Welcome drink", "- A printed photo to take home", "A quiet evening of film cameras, chai and stories from the old city."]); assert.deepEqual(b.gets, ["Welcome drink", "A printed photo to take home"]);
});
test("a train fare or an advance isn't the price of a trek", () => {
  assert.equal(readPrice("₹ 899\n- The best and cheapest way to reach Thakurwadi village is by train. The nearest railway station is Panvel, then a shared jeep for ₹ 30 each.").min, 899);
  assert.equal(readPrice("Without Travelling – ₹2,799 per person\nReserve your New Year camping ticket by paying just ₹500 per person.\n- Rs.500 Advance payment is Non Refundable.").min, 2799);
  assert.equal(readPrice("Trek from Kalyan by train: ₹1,499 per person").min, 1499); assert.equal(readPrice("Entry ₹199, near Dadar railway station").min, 199);
});

test("a line-up holds people and bands, never buttons, days or songs", () => {
  const who = (l: string[]) => readDetails(l).people?.map((p) => (p.role ? `${p.name}: ${p.role}` : p.name));
  assert.deepEqual(who(["Featuring: Lise Davidsen, Joyce DiDonato, Jonas Kaufmann, and more.", "Save Event", "Share", "Goldfinch Hotel"]), ["Lise Davidsen", "Joyce DiDonato", "Jonas Kaufmann"]);
  assert.deepEqual(who(["Who's taking the stage", "## Sonu Nigam", "Singer", "About artist", "1.", "Guzarish", "2.", "Saathiya"]), ["Sonu Nigam: Singer"], "the songs under him aren't performers"); assert.deepEqual(who(["## Speakers", "Prof. Chandrika Parmar", "Director", "Know more", "Yogesh Singh - iOS Developer, Acme"]), ["Prof. Chandrika Parmar: Director", "Yogesh Singh: iOS Developer, Acme"]);
  assert.equal(who(["Artists", "Thursday", "MoreAll", "Foo Fighters"]), undefined, "two lines that name nobody end it"); assert.deepEqual(who(["## Line-up", "DJ Nucleya", "A.R. Rahman", "The Pretty Reckless"]), ["DJ Nucleya", "A.R. Rahman", "The Pretty Reckless"]);
  assert.deepEqual(readDetails(["Facilities at the event", "Food and drinks can be purchased", "Limited wheelchair accessibility"]).know, ["Food and drinks can be purchased", "Limited wheelchair accessibility"]);
});
