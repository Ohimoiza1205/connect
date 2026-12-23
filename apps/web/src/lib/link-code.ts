/** What a link carries after the #, without what a chat or an advertiser added to its end. */
export const codeIn = (hash: string) =>
  hash
    .replace(/^#/, "")
    .replace(/[^A-Za-z0-9_.-][^]*$/, "")
    .replace(/\.+$/, "");

/** "Skip to content" changes the same part of the address, and it is not somebody's link. */
const SKIP = "#main";

/**
 * Reads a page's link code now and whenever it changes: a second link in the same tab, Back,
 * and a link of the site itself to this same page without a code.
 */
export function followLinkCode(read: (code: string) => void) {
  const router: unknown = window.history.state;
  const now = () => {
    // The browser makes the entry for a second link itself. Without the router's note in it, Back
    // would later show the address but not the page.
    if (!window.history.state) window.history.replaceState(router, "", window.location.href);
    if (window.location.hash !== SKIP) read(codeIn(window.location.hash));
  };
  // The router changes the address without telling anyone.
  const pressed = (e: MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target instanceof Element ? e.target.closest("a") : null;
    if (!a || a.target === "_blank" || a.hash || !window.location.hash) return;
    if (a.origin === window.location.origin && a.pathname === window.location.pathname) read("");
  };
  if (window.location.hash === SKIP) read("");
  now();
  window.addEventListener("hashchange", now);
  document.addEventListener("click", pressed);
  return () => {
    window.removeEventListener("hashchange", now);
    document.removeEventListener("click", pressed);
  };
}
