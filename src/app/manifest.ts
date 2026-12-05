import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "SDEX Studio", short_name: "SDEX", start_url: "/", display: "standalone", background_color: "#0a0a0d", theme_color: "#0a0a0d", icons: [{ src: "/icon-512.png", sizes: "512x512", type: "image/png" }] };
}
