"use client";
// The phone's bottom bar has room for six screens. The other five are here, Settings first. On the Mac the side menu shows them all.
import { A } from "../router.tsx"; import { css, Head } from "../bits.tsx"; import { Icon } from "../art.tsx"; import { MORE } from "../menu.ts";
export const More = () => <div className="rest"><Head title="More" /><nav className="paper" aria-label="More screens" style={css({ "--r": "-.4deg" })}>{[...MORE.slice(-1), ...MORE.slice(0, -1)].map(([k, to, n, what]) => <A key={k} href={to}><Icon k={k} /><span><b>{n}</b>{what}</span></A>)}</nav></div>;
