import type { MetadataRoute } from "next";

export const runtime = "edge";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Code Init AI Resume",
    short_name: "Code Init",
    description: "A Progressive Web App built with Next.js",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#000000",
    icons: [
      {
        src: "/ai-resume/icon.png",
        sizes: "512x512",
        type: "image/png"
      }
    ]
  };
}
