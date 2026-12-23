import { type Failure, type Problem, pageShape, problemFrom } from "./problem";

/** A page that breaks over and over says so a few times, not for ever. */
const MOST = 5;
const told = new Set<string>();

function send(p: Problem) {
  const key = `${p.page} ${p.name} ${p.at}`;
  if (told.size >= MOST || told.has(key) || !navigator.onLine) return;
  told.add(key);
  // No cookies and no address of the page: it does not say who, or which meeting. (Not
  // "no-referrer": with that a browser sends "Origin: null", which our server refuses.)
  void fetch("/api/problems", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "strict-origin",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(p),
  }).catch(() => undefined);
}

export function reportError(error: unknown) {
  try {
    const p = problemFrom(error, window.location.pathname);
    if (p) send(p);
  } catch {
    // Telling about a problem must never be one.
  }
}

/** Something did not work without an error, such as a call that stays silent. */
export function reportFailure(name: Failure) {
  try {
    send({ page: pageShape(window.location.pathname), name, at: null });
  } catch {
    // As above.
  }
}
