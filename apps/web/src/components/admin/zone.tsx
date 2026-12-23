"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Tells the server which time zone days are meant in, for pages that sort things by day. */
export function ZoneCookie({ name, known }: { name: string; known: string }) {
  const router = useRouter();
  useEffect(() => {
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!here || here === known) return;
    document.cookie = `${name}=${encodeURIComponent(here)}; path=/admin; max-age=31536000; samesite=strict`;
    router.refresh();
  }, [name, known, router]);
  return null;
}
