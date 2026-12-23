/** What a link carries after the #, without what a chat or an advertiser added to its end. */
export const codeIn = (hash: string) =>
  hash
    .replace(/^#/, "")
    .replace(/[^A-Za-z0-9_.-][^]*$/, "")
    .replace(/\.+$/, "");

/** "Skip to content" changes the same part of the address, and it is not somebody's link. */
const SKIP = "#main";

/** Sent to the window by a page that wants to begin with nothing in it. */
export const START_AGAIN = "connect:start-again";

/**
 * Reads a page's link code now and whenever it changes: a second link in the same tab, Back,
 * and a link of the site itself to this same page without a code.
 */
export function followLinkCode(read: (code: string) => void) {
  const router: unknown = window.history.state;
  let last: string | undefined;
  /** Back can change the address without changing the code: what was drawn since stays. */
  const tell = (code: string) => {
    if (code === last) return;
    last = code;
    read(code);
  };
  const fresh = () => {
    last = "";
    read("");
  };
  const now = () => {
    // The browser makes the entry for a second link itself. Without the router's note in it, Back
    // would later show the address but not the page.
    if (!window.history.state) window.history.replaceState(router, "", window.location.href);
    if (window.location.hash !== SKIP) tell(codeIn(window.location.hash));
  };
  // The router changes the address without telling anyone.
  const pressed = (e: MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target instanceof Element ? e.target.closest("a") : null;
    if (!a || a.target === "_blank" || a.hash || !window.location.hash) return;
    if (a.origin === window.location.origin && a.pathname === window.location.pathname) tell("");
  };
  if (window.location.hash === SKIP) tell("");
  now();
  window.addEventListener("hashchange", now);
  document.addEventListener("click", pressed);
  window.addEventListener(START_AGAIN, fresh);
  return () => {
    window.removeEventListener("hashchange", now);
    document.removeEventListener("click", pressed);
    window.removeEventListener(START_AGAIN, fresh);
  };
}
