import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "SDEX Studio", short_name: "SDEX", start_url: "/", display: "standalone", background_color: "var(--bg-canvas)", theme_color: "var(--bg-canvas)", icons: [{ src: "/icon-512.png", sizes: "512x512", type: "image/png" }] };
}
