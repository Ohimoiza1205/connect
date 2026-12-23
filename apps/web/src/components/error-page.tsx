"use client";

/** A server error's code, which staff can find in the logs. Null for errors in the browser. */
export const errorCode = (error: unknown): string | null =>
  typeof error === "object" && error !== null && "digest" in error
    ? String(error.digest).slice(0, 40)
    : null;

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
  return (
    <div role="alert" className="max-w-md">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-text-2">{text}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="button"
          onClick={() => retry()}
          className="min-h-11 rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover"
        >
          Try again
        </button>
        {/* A full page load on purpose: it also recovers when the app was updated meanwhile. */}
        <a href={home.href} className="text-accent underline">
          {home.label}
        </a>
      </div>
      {code ? (
        <p className="mt-6 text-sm text-text-2">
          If it keeps happening, tell us this code: <span className="font-mono">{code}</span>
        </p>
      ) : null}
    </div>
  );
}
