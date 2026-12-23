/**
 * Only same-site paths, so a "next" parameter cannot send people to other sites. Control characters
 * are refused because browsers drop tabs and line breaks, which would turn "/<tab>/x" into "//x".
 */
export function safeNext(next: string | null | undefined, fallback = "/home"): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\") ||
    /[\u0000-\u001f]/.test(next)
  )
    return fallback;
  return next;
}

/** An Admin page to return to after staff sign-in. Anything else becomes the Admin start page. */
export function adminNext(next: string | null | undefined): string {
  const path = safeNext(next, "/admin");
  // Resolved first, so "/admin/../home" is judged by where it really leads.
  const { pathname } = new URL(path, "http://x");
  const inside = pathname === "/admin" || pathname.startsWith("/admin/");
  const outsideConsole = /^\/admin\/(sign-in|invite)(\/|$)/.test(pathname);
  return inside && !outsideConsole ? path : "/admin";
}
