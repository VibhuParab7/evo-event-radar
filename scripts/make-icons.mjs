// Draws EVO's app icon: a yellow handbill pinned to a painted wall. Run: node scripts/make-icons.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"; import { openChrome } from "./lib-chrome.mjs";
const at = new URL("../public/", import.meta.url), b64 = (p, t) => `data:${t};base64,${readFileSync(new URL(p, at)).toString("base64")}`, font = b64("fonts/khand-700.woff2", "font/woff2"), paint = b64("tex/paint.webp", "image/webp"), paper = b64("tex/paper.webp", "image/webp");
// `room` is how much of the square the handbill fills. Android crops maskable icons to a circle, so that one keeps more wall around it.
const page = (n, room) => `<!doctype html><style>@font-face{font-family:K;src:url(${font})}*{box-sizing:border-box}html,body{margin:0;width:${n}px;height:${n}px;overflow:hidden}
.w{position:relative;width:${n}px;height:${n}px;background:url(${paint}) 0 0/${n * 2}px,linear-gradient(#dfeadd 0 27%,#15443d 27% 30.5%,#277a69 30.5%);background-blend-mode:soft-light,normal;font-size:${n * room}px}
.s{position:absolute;left:50%;top:51%;width:1em;height:.74em;translate:-50% -50%;rotate:-5deg;filter:drop-shadow(0 .03em .02em #0a2a2699)}
.p{position:absolute;inset:0;background:url(${paper}) center/.9em,#ffe14d;background-blend-mode:multiply;clip-path:polygon(0 3%,9% 0,21% 3%,34% 1%,47% 3%,61% 0,74% 2%,88% 0,100% 2%,99% 24%,100% 51%,99% 76%,100% 98%,88% 100%,73% 97%,58% 100%,44% 98%,29% 100%,14% 97%,0 99%,1% 74%,0 49%,1% 22%)}
b{position:absolute;inset:0;display:grid;place-items:center;font:700 .62em/1 K;letter-spacing:-.015em;color:#000;padding-top:.115em}
i{position:absolute;left:50%;top:-.055em;width:.15em;height:.15em;margin-left:-.075em;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff 0 9%,#ff5a4a 20%,#c3150f 62%,#7d0805);box-shadow:.02em .045em .03em #0006}</style><div class="w"><div class="s"><div class="p"></div><b>EVO</b><i></i></div></div>`;
mkdirSync(new URL("icons/", at), { recursive: true }); const c = await openChrome({ port: Number(process.env.CHROME_PORT) || undefined });
for (const [name, n, room] of [["icon-192", 192, .84], ["icon-512", 512, .84], ["apple-180", 180, .84], ["mask-512", 512, .62], ["badge-96", 96, 0]]) {
  const p = await c.newPage({ width: n, height: n, scale: 1 }), html = room ? page(n, room) : `<!doctype html><style>@font-face{font-family:K;src:url(${font})}html,body{margin:0;background:transparent}b{display:grid;place-items:center;width:96px;height:96px;font:700 62px/1 K;color:#fff;padding-top:12px;box-sizing:border-box}</style><b>EVO</b>`;
  await p.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } }); await p.goto(`data:text/html;base64,${Buffer.from(html).toString("base64")}`, { wait: 500 }); await p.run("document.fonts.ready.then(()=>1)");
  writeFileSync(new URL(`icons/${name}.png`, at), Buffer.from((await p.send("Page.captureScreenshot", { format: "png" })).data, "base64")); await p.close().catch(() => {}); console.log(name);
}
await c.close(); process.exit(0);
