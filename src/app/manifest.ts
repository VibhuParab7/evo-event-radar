import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EVO", short_name: "EVO", description: "Everything worth going to in Mumbai", id: "/", start_url: "/", scope: "/", display: "standalone", background_color: "#277a69", theme_color: "#277a69", lang: "en-IN",
    icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icons/mask-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    shortcuts: [{ name: "Radar", url: "/radar" }, { name: "IIT IIM", url: "/iit" }, { name: "My plan", url: "/plan" }, { name: "Add an event", url: "/add" }],
  };
}
