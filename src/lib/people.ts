// Tidies what you type about someone you met. Nothing here ever looks a person up.
/** "@name", "instagram.com/name" or "name" all become "name". Null means it isn't one. */
export const handleOf = (s: string) => { const h = s.trim().replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, ""); return h ? (/^[A-Za-z0-9._]{1,30}$/.test(h) ? h.toLowerCase() : null) : ""; };
/** Only a LinkedIn address is kept, without its tracking parts. */
export const linkedinOf = (s: string) => { const v = s.trim(); if (!v) return ""; try { const u = new URL(/^https?:/i.test(v) ? v : `https://${v}`); return /(^|\.)linkedin\.com$/i.test(u.hostname) && u.pathname.length > 1 ? `https://www.linkedin.com${u.pathname.replace(/\/$/, "")}` : null; } catch { return null; } };
export const letterOf = (n: string) => { const c = n.trim().normalize("NFD")[0]?.toUpperCase() ?? "#"; return /[A-Z]/.test(c) ? c : "#"; };
