"use client";
import { unstable_isUnrecognizedActionError } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { askFeedback } from "@/lib/feedback";
import { reportError } from "@/lib/report-problem";

/** A server error's code, which staff can find in the logs. Null for errors in the browser. */
export const errorCode = (error: unknown): string | null =>
  typeof error === "object" && error !== null && "digest" in error
    ? String(error.digest).slice(0, 40)
    : null;

/**
 * The app was updated while this page was open, and the page asks for something that is no longer
 * there. Trying again cannot work: the page itself has to be loaded again.
 */
export function wasUpdated(error: unknown): boolean {
  if (unstable_isUnrecognizedActionError(error)) return true;
  return (
    error instanceof Error &&
    (error.name === "ChunkLoadError" ||
      /loading (css )?chunk|failed to load chunk|dynamically imported module/i.test(error.message))
  );
}

const watchLine = (tell: () => void) => {
  window.addEventListener("online", tell);
  window.addEventListener("offline", tell);
  return () => {
    window.removeEventListener("online", tell);
    window.removeEventListener("offline", tell);
  };
};
const useOnline = () =>
  useSyncExternalStore(
    watchLine,
    () => navigator.onLine,
    () => true,
  );

/** What people see when a page fails: what happened, what to try, and a code to quote. */
export function ErrorMessage({
  error,
  retry,
  title = "This page did not load",
  text = "Something went wrong on our side. What you saved before is safe.",
  home = { href: "/home", label: "Go to Home" },
}: {
  error: unknown;
  retry: () => void;
  title?: string;
  text?: string;
  home?: { href: string; label: string };
}) {
  const code = errorCode(error);
  const online = useOnline();
  const updated = online && wasUpdated(error);
  // The internet was gone when it failed, and is back: what they wanted is done by itself.
  const wasOffline = useRef(!online);
  useEffect(() => {
    if (!online) wasOffline.current = true;
    else if (wasOffline.current) {
      wasOffline.current = false;
      retry();
    }
  }, [online, retry]);
  // React hands errors in a page to this screen only, so the page's own listener never sees them.
  useEffect(() => reportError(error), [error]);
  return (
    <div role="alert" className="max-w-md">
      <h1 className="text-xl font-semibold">
        {!online ? "You have no internet right now" : updated ? "Connect was just updated" : title}
      </h1>
      <p className="mt-2 text-text-2">
        {!online
          ? "Nothing that you saved is lost. This page goes on by itself as soon as the internet is back."
          : updated
            ? "This page was open since before the update. Load it again to go on. What you pressed last was not done."
            : text}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="button"
          onClick={() => (updated ? window.location.reload() : retry())}
          className="min-h-11 rounded-full bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover"
        >
          {updated ? "Load the page again" : "Try again"}
        </button>
        {/* A full page load on purpose: it also recovers when the app was updated meanwhile. */}
        <a href={home.href} className="text-accent underline">
          {home.label}
        </a>
        <button type="button" onClick={askFeedback} className="text-accent underline">
          Tell us what happened
        </button>
      </div>
      {code ? (
        <p className="mt-6 text-sm text-text-2">
          If it keeps happening, tell us this code: <span className="font-mono">{code}</span>
        </p>
      ) : null}
    </div>
  );
}
