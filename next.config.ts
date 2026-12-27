import type { NextConfig } from "next";

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const db = supabase ? `${new URL(supabase).origin} ${new URL(supabase).origin.replace("https", "wss")}` : "";
// What the pages may load. Organisers' posters come from many sites, so pictures are allowed from any secure address; code is not.
const CSP = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "font-src 'self'",
  "img-src 'self' data: blob: https:", `connect-src 'self' data: blob: https://tiles.openfreemap.org https://api.open-meteo.com ${db}`, "worker-src 'self' blob:", "frame-src https://www.instagram.com https://www.youtube-nocookie.com",
  "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  devIndicators: false,
  agentRules: false,
  // The whole app is one page that reads the address itself. That lets it open any screen with no signal.
  async rewrites() {
    return { beforeFiles: [], afterFiles: [{ source: "/:screen(event|world|radar|iit|contest|fest|abroad|trip|worlds|plan|circle|stamps|ask|add|control|settings|more|login)/:rest*", destination: "/" }], fallback: [] };
  },
  async headers() {
    return [
      { source: "/:all*", headers: [{ key: "Content-Security-Policy", value: CSP }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      { source: "/:kind(fonts|photos|tex|icons)/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};
export default config;
