import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "EVO", description: "Everything worth going to in Mumbai", applicationName: "EVO", robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "EVO", statusBarStyle: "black-translucent" }, formatDetection: { telephone: false, email: false, address: false, date: false },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-180.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#277a69" };

// Sets the time of day before the first paint, so the wall never flashes the wrong colour.
const early = `try{var d=document.documentElement,c=JSON.parse(localStorage.getItem("evo-look")||"{}");d.dataset.part=c.part||"noon";d.dataset.rain=c.rain||"0"}catch(e){}`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" data-part="noon" data-rain="0" suppressHydrationWarning>
      <head>
        {["khand-700", "khand-600", "mukta-400", "yatra-one"].map((f) => <link key={f} rel="preload" href={`/fonts/${f}.woff2`} as="font" type="font/woff2" crossOrigin="" />)}
        <script dangerouslySetInnerHTML={{ __html: early }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
