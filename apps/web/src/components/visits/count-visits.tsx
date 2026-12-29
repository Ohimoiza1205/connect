"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { asksNotToBeCounted, countedUrl } from "@/lib/visits";

type Visit = { url: string };
type Say = [name: "beforeSend", fn: (v: Visit) => Visit | null] | [name: "pageview", e: object];

declare global {
  interface Window {
    /** Vercel's counter. Until its script is here, what is said waits in `vaq`. */
    va?: (...said: Say) => void;
    vaq?: Say[];
  }
}

function start() {
  if (window.va) return;
  window.va = (...said) => void (window.vaq ??= []).push(said);
  // The last gate: whatever the script wants to send passes here first.
  window.va("beforeSend", (v) => {
    const url = countedUrl(v.url);
    return url ? { ...v, url } : null;
  });
  const script = document.createElement("script");
  script.src = "/_vercel/insights/script.js";
  script.defer = true;
  // It would follow people into the app. We say ourselves which pages count.
  script.dataset.disableAutoTrack = "1";
  document.head.append(script);
}

/** Counts a visit to a public page with Vercel Web Analytics: no cookie, no name (D-103). */
export function CountVisits() {
  const path = usePathname();
  useEffect(() => {
    if (asksNotToBeCounted(navigator) || !countedUrl(location.origin + path)) return;
    start();
    window.va?.("pageview", { path });
  }, [path]);
  return null;
}
