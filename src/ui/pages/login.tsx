"use client";
// Signing in is a gate pass, the slip a watchman fills in before he lifts the barrier. One email, six digits, and you're in.
import { useEffect, useRef, useState } from "react";
import { f } from "../../lib/time.ts"; import { now, refresh, set as tell } from "../store.ts"; import { Paper } from "../bits.tsx";

const SAY = { wrong: "That code didn't work. Codes run out after ten minutes, so make a new one.", wait: "Too many tries. Wait a few minutes, then try again.", offline: "No signal. Signing in needs a connection." };
export function Login() {
  const [email, setEmail] = useState(""), [code, setCode] = useState(""), [busy, work] = useState(false), [bad, fail] = useState(""), [mailed, sent] = useState(""), [open, lift] = useState(false), box = useRef<HTMLInputElement>(null);
  useEffect(() => { try { setEmail(localStorage.getItem("evo-email") ?? ""); } catch { /* private window */ } }, []);
  const okMail = /^\S+@\S+\.\S+$/.test(email.trim());
  const go = async (c = code) => { if (busy) return; if (!okMail) { fail("Write the email you gave EVO."); return; } if (c.length < 6) { fail("The code has six digits."); box.current?.focus(); return; } work(true); fail(""); const { enter } = await import("../cloud.ts"), r = await enter(email, c).catch(() => "offline" as const); if (r !== true) { work(false); setCode(""); fail(SAY[r]); box.current?.focus(); return; } try { localStorage.setItem("evo-email", email.trim().toLowerCase()); } catch { /* private window */ } lift(true); setTimeout(() => { tell({ net: "loading" }); void refresh(); }, 900); };
  const type = (v: string) => { const d = v.replace(/\D/g, "").slice(0, 6); setCode(d); if (bad) fail(""); if (d.length === 6 && okMail) void go(d); };
  const link = async () => { if (!okMail) { fail("Write your email first."); return; } work(true); const { mail } = await import("../cloud.ts"), r = await mail(email).catch(() => "offline" as const); work(false); if (r === "sent") sent("If that's the right email, a link is on its way. Open it in this browser. On an iPhone the link opens Safari, so use a code for the Home Screen app."); else fail(r === "wait" ? "The free email service sends two an hour. Use a code instead, or try later." : SAY.offline); };
  return <div className="gate"><header className="head"><div className="top"><span className="brand">EVO</span></div></header>
    <Paper id="gatepass" as="section" className={`gpass ${open ? "in" : ""}`} fix="pin" tilt={0.7}><form noValidate onSubmit={(e) => { e.preventDefault(); void go(); }}>
      <h1><span lang="mr">प्रवेश पास</span>Gate pass</h1><dl><div><dt>Date</dt><dd>{f.date(now())} {f.year(now())}</dd></div><div><dt>To see</dt><dd>What's on in Mumbai</dd></div></dl>
      <label className="field"><span>Your email</span><input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => { setEmail(e.target.value); fail(""); }} /></label>
      <label className="six"><span>One-time code</span><input ref={box} value={code} onChange={(e) => type(e.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" aria-describedby="where" aria-invalid={!!bad} disabled={open} /><i aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((n) => <b key={n} className={n === code.length ? "cur" : ""}>{code[n] ?? ""}</b>)}</i></label>
      {bad ? <p className="flag" role="alert">{bad}</p> : null}<button className="btn" disabled={busy || open}>{open ? "Come in" : busy ? "Checking" : "Open the gate"}</button>{open ? <em className="instamp" aria-hidden="true">IN<small>{f.time(now())}</small></em> : null}</form></Paper>
    <Paper id="where" anchor="where" as="section" className="info" tilt={-0.6}><h2>Where the code comes from</h2><p><b>From a device that's already signed in.</b> Open Settings there (on a phone it's under More) and tap Make a code.</p><p><b>From your Mac.</b> Open Terminal and run <code>cd ~/Desktop/EVO && npm run code</code></p><div className="ways"><button disabled={busy} onClick={() => void link()}>Email me a link instead</button></div>{mailed ? <p role="status">{mailed}</p> : null}</Paper></div>;
}
