// The shapes of everything EVO stores. The scan writes them, the app reads them.
export type SectionId = "run" | "ride" | "skate" | "play" | "iit-iim" | "campus" | "after-dark" | "build" | "culture" | "outdoors" | "wild";
export type DateStatus = "Confirmed" | "Reported" | "Expected";
export type Point = [lat: number, lng: number];

export type Source = { name: string; url: string; kind: "official" | "seller" | "listing"; checked: string };
export type Post = { url: string; kind: "reel" | "post"; by: string; says?: string };
export type Tier = { name: string; price: number | null; note?: string };
export type Part = { value: number | null; because: string };
export type Crowd = { organiser: Part; curation: Part; venue: Part; meet: Part; warning?: string };

export type Details = {
  about?: string;                                   // EVO's own words, or facts put together by the scan
  quote?: string;                                   // a short line from the page, always shown in quotes with a link
  programme?: { time: string; what: string }[];
  people?: { name: string; role?: string }[];
  gets?: string[];
  bring?: string[];
  rules?: string[];
  know?: string[];                                  // things to know: language, seating, pets, parking
  refund?: string;
  faqs?: { q: string; a: string }[];
  links?: { label: string; url: string }[];
};

export type Event = {
  id: string;
  title: string;
  line: string;
  section: SectionId;
  tags: string[];
  start: string;                                    // ISO time with +05:30
  end?: string | null;
  timeUnknown?: boolean;
  venue: string;
  address?: string;
  area?: string;
  at?: Point | null;
  price: { min: number | null; max?: number | null; note?: string; tiers?: Tier[]; /** the page says "onwards" and gives no top price */ from?: boolean };
  age: { min: number | null; text?: string | null };
  outsiders?: string | null;
  action: { label: string; url: string };
  regClose?: string | null;
  organiser: { name: string; url?: string; instagram?: string; record?: string };
  sources: Source[];
  dateStatus: DateStatus;
  status: "on" | "changed" | "cancelled" | "sold-out" | "postponed";
  changes?: { at: string; what: string }[];
  flags?: string[];
  confidence: number;                               // 0 to 1. Under 0.6 goes to the Review tray.
  poster?: { url: string; credit: string; page: string } | null;
  details?: Details;
  posts?: Post[];
  crowd?: Crowd;
  solo?: boolean;
  inst?: string;                                    // campus key, for IIT, IIM and college events
  href?: string;                                    // set when the plan already has a page of its own, like a fest or a contest
  firstSeen: string;
  lastChecked: string;
};

export type Contest = {
  id: string; name: string; inst: string; /** The organiser's own name, when it isn't a college EVO has a page for */ by?: string; fest?: string; kind: string; line: string; url: string;
  eligible: "yes" | "check" | "no"; rule: string; ruleNote?: string; matches: string[]; why?: string;
  regClose: string; /** its page gives a day but no time */ regDay?: true; submit: { text: string; at?: string } | null; final: { text: string; start?: string; exact?: boolean };
  team: { min: number; max: number; solo: boolean; cross: string; note?: string };
  build: string; steps: string[]; rounds: { name: string; what: string; when: string; where: string }[]; draw: (number | null)[];
  cost: string; prize: string; extras: string; hard: { hours: string; skills: string }; plan: string[]; ideas: string[]; ai: string;
  contact?: string; flags?: string[]; auto?: boolean; sources: Source[]; firstSeen: string; lastChecked: string;
};
/** A contest that takes students like you but isn't open yet, or gives no last date. */
export type Soon = { id: string; name: string; host: string; when: string; line: string; todo: string; match: string[]; /** when it stops being worth showing */ until: string; url: string; /** its rules don't allow automatic reading, so EVO only links to it */ look?: false; mark?: string; seen?: string; /** the day its page last read differently */ changed?: string };
export type Hidden = { id: string; name: string; inst: string; why: string; url?: string; regClose?: string };

export type Fest = {
  id: string; name: string; inst: string; start: string | null; end: string | null; when: string; status: DateStatus; kind: string; big: string;
  lineup: string[]; pass: string; how: string; idn: string; walkins: string; stay: string; last?: string; note?: string;
  url?: string; action?: string; rail?: string | null; air?: string | null; outsiders?: string; sources: Source[]; lastChecked: string; changes?: { at: string; what: string }[];
  /** Last dates, written so that a day can follow: "Payment for the pass closes". `at` is a day, or a day and a time when the page gives one. */ by?: { what: string; at: string }[];
};
export type Learn = { id: string; name: string; inst: string; when: string; status: DateStatus; fit: "yes" | "check"; fitNote: string; deadline: string; cost: string; gives: string; need: string; url?: string; action?: string; sources?: Source[]; /** when signing up closes */ closes?: string };
export type Club = { id: string; name: string; script?: string; section: SectionId; area: string; when: string; time: string; line: string; url: string; home?: boolean; instagram?: string; /** for something that comes once a year: the last day it could still be this year's */ until?: string };
/** 1 and 2 are IITs and IIMs. 3 is every other top college or big company whose contests are worth a look. */
export type Institute = { name: string; city: string; tier: 1 | 2 | 3 | 4; at?: Point; short?: string };

// ---- Abroad: events and summer programmes outside India that you apply to from here
export type Paid = "yes" | "part" | "no" | "unknown";
export type Money = { amount: number | null; currency?: string; per?: "total" | "night" | "day" | "week" | "month"; text: string };
export type Trip = {
  id: string; name: string; /** a few days, or a whole summer programme */ type: "visit" | "summer"; kind: string; line: string; about: string; why: string;
  host: string; city: string; country: string; region: string; at?: Point | null; /** the airport's three letters */ air?: string; pic?: string; standing?: string;
  start: string | null; end: string | null; when: string; status: DateStatus;
  opens: string | null; /** the last moment to apply, in Mumbai time */ closes: string | null; /** the page gives a last day but no time */ closesDay?: boolean; closesNote?: string; answer?: string; /** the day they say who is chosen, when it's known */ answerBy?: string; state: "open" | "soon" | "closed" | "unknown";
  applyFee: Money; /** what a chosen person pays the organiser */ fee: Money; aid?: string; covers: { stay: Paid; food: Paid; flights: Paid; visa: Paid; text: string }; money?: { stay?: Money | null; food?: Money | null; flights?: Money | null; stipend?: Money | null };
  who: string; can: "yes" | "check" | "no"; canWhy: string; ages?: { min?: number; max?: number }; team: { min: number; max: number; solo: boolean; note?: string | null };
  send: string; stages: { name: string; when: string; where: string }[]; match: string[]; notes?: string[]; priority: 1 | 2 | 3; /** only when the usual visitor visa isn't enough */ visa?: { name: string; fee: Money; line: string; url?: string };
  url: string; apply?: string; sources: Source[]; firstSeen: string; lastChecked: string; changes?: { at: string; what: string }[]; flags?: string[];
};
/** One country's visa rule and a student's daily costs. The visa part is from official pages, the rest is EVO's estimate. */
export type Country = {
  country: string; code: string; region: string; currency: string; at?: Point;
  visa: { need: "visa" | "e-visa" | "free" | "on-arrival" | "register"; name: string; fee: Money; service?: Money | null; takes: string; /** days from asking for an appointment to holding the visa, on the slow side */ days: number; /** the same for a student or exchange visa, where that queue is different */ studyDays?: number; /** the day those waits were read */ asOf?: string; line: string; url: string }; advice?: string | null;
  flight: { low: number; usual: number; text: string; url?: string; checked: string }; night: Money; food: Money; local: Money; sources: { name: string; url: string; official: boolean }[]; sure: "high" | "medium" | "low";
};
/** Not for you this year: it needs a later year of study, or it has closed. */
export type Later = { name: string; host: string; country: string; url: string; from?: string; opens?: string; why: string; /** closed to students at Indian colleges, whatever the year */ bar?: boolean };
/** Something the daily search found by itself and nobody has checked yet. */
export type Found = { id: string; title: string; where?: string; closes?: string | null; paid?: string; url: string; official?: string; source: string; type: "visit" | "summer"; firstSeen: string; /** when EVO last opened the organiser's page and saw no fee to apply */ clean?: string };
export type Rates = { at: string; /** rupees for one unit */ inr: Record<string, number>; source: string };
export type Abroad = { trips: Trip[]; later: Later[]; found: Found[]; countries: Country[]; rates: Rates };

export type Feed = {
  /** Missing in lists saved before 26 December 2026. */ abroad?: Abroad;
  builtAt: string;
  events: Event[]; review: Event[];
  contests: Contest[]; hidden: Hidden[]; fests: Fest[]; learn: Learn[]; clubs: Club[]; soon?: Soon[];
  posts: (Post & { at?: string; section?: SectionId; title: string; eventId?: string })[];
};

export type SourceHealth = { id: string; name: string; url: string; ok: boolean; found: number; ms: number; note?: string; lastGood?: string; access: string };
/** Something EVO can't read by itself, such as a calendar uploaded as a picture. */
export type Look = { title: string; url: string; since: string };
export type ScanReport = { /** which version of the reading rules made this list */ reader?: string; look?: Look[]; startedAt: string; endedAt: string; kind: "full" | "light"; where: string; sources: SourceHealth[]; events: number; added: number; changed: number; dropped: number; ai: { used: number; limit: number; note: string } };

// Private to you. Never in the feed, never in the code.
export type Me = { born: string; college: { name: string; at: Point }; home: { name: string; at: Point }; year?: string; interests: string[]; busy: { from: string; to: string; what: string }[]; quiet: { from: number; to: number }; /** what a trip abroad may cost, and when the summer break is */ purse?: { visit: number; summerFine?: number; summer: number; breakFrom?: string; breakTo?: string }; taste?: Record<string, { v: number; stars: number; n: number }> };
export type Status = "saved" | "registered" | "attended";
export type Stage = "Interested" | "Team forming" | "Registered" | "Submitted" | "Final" | "Done";
