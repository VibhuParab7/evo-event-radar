// Who EVO is for: where they study, where they live and what they like. It comes from data/hand/me.json.
// No name and no birth date live here. Those stay in Settings, on your own device.
import WHO from "../../data/hand/me.json" with { type: "json" }; import type { Me, Point } from "./types.ts";
export const COLLEGE = WHO.college, HOUSE = WHO.home, AROUND = WHO.near;
/** Until Settings has a birth date, EVO works with a careful one, so it never says yes to a 21+ night by mistake. */
export const BLANK: Me = { born: "2008-01-01", college: { name: COLLEGE.name, at: COLLEGE.at as Point }, home: { name: HOUSE.name, at: HOUSE.at as Point }, interests: WHO.interests, busy: [], quiet: { from: 23, to: 7 } };
const plain = (s: string) => s.replace(/[^\p{L}\d ]/gu, "");
/** The home area's name in a question or a listing. */
export const HOME_WORD = new RegExp(`\\b${plain(HOUSE.name)}\\b`, "i");
/** Any area close to college or home. */
export const AROUND_WORD = new RegExp(`\\b(${AROUND.map(plain).join("|")})\\b`, "i");
