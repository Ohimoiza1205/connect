import type { MetadataRoute } from "next";

/** Lets people add Connect to their Home Screen or desktop. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Connect",
    short_name: "Connect",
    description: "Meet, teach, learn and collaborate in one place.",
    id: "/home",
    start_url: "/home",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    shortcuts: [
      { name: "Meetings", url: "/meetings" },
      { name: "Whiteboards", url: "/boards" },
      { name: "Messages", url: "/messages" },
    ],
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
