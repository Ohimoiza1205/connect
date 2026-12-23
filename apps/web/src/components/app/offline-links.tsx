"use client";
import { useEffect, useState } from "react";

/**
 * Without a connection a link would put the browser's own error page here, and take what is on
 * this page with it. The page stays, and says why nothing happened.
 */
export function OfflineLinks() {
  const [said, setSaid] = useState(false);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (navigator.onLine || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return;
      if (link.origin !== location.origin) return;
      if (link.hash && link.pathname === location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setSaid(true);
    };
    const over = () => setSaid(false);
    // On the window, so it comes before the links and menus of the page.
    window.addEventListener("click", onClick, { capture: true });
    window.addEventListener("online", over);
    return () => {
      window.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("online", over);
    };
  }, []);
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-5 lg:bottom-6"
    >
      {said ? (
        <p className="rounded-lg border border-border bg-raised px-4 py-3 shadow-[0_8px_28px_rgba(20,23,28,0.14)]">
          You are offline, so this cannot open. The page you are on stays as it is.
        </p>
      ) : null}
    </div>
  );
}
