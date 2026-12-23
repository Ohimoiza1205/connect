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
