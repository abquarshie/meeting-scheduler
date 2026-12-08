import type { MetadataRoute } from "next";

// Lets the app be added to the Dock (Safari: File → Add to Dock) or a phone's home screen, opening in its own window.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Meeting Scheduler",
    short_name: "Scheduler",
    description: "Midweek and weekend assignments, S-89 slips and the S-140",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f5f7",
    theme_color: "#f5f5f7",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
