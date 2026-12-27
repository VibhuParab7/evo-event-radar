// What every source reader is given, and what it gives back.
import type { Abroad, Contest, Event, Fest, Hidden, Learn, Post, Soon } from "../src/lib/types.ts";
import type { Memory } from "./net.ts";
export type Ctx = { now: Date; kind: "full" | "light"; mem: Memory; log: (s: string) => void; /** When to stop opening pages and hand over what it has. */ until: number; env: Record<string, string | undefined> };
import type { Look } from "../src/lib/types.ts";
export type Out = { events: Event[]; review?: Event[]; contests?: Contest[]; hidden?: Hidden[]; fests?: Partial<Fest>[]; abroad?: Abroad; soon?: Soon[]; learn?: Learn[]; posts?: (Post & { title: string; at?: string })[]; handles?: { handle: string; from: string }[]; /** Accounts that Instagram says it can't find. */ gone?: string[]; note?: string; blocked?: string; /** Things only a person can read. They wait in the In-tray. */ look?: Look[]; /** Only part of its list was read this time, so what it didn't get to stays as it was. */ part?: boolean; /** Its calendar was read to the end, so an empty answer is a real one, not a half-loaded page. */ whole?: boolean; tried?: { route: "page" | "feed" | "browser" | "sitemap"; ok: boolean; found: number; why?: string }[] };
export type Site = { id: string; light?: boolean; read: (c: Ctx) => Promise<Out> };
