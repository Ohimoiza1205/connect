/**
 * Content Security Policy (SEC-30). Scripts need the per-request nonce; 'strict-dynamic' lets
 * those trusted scripts load the app's own chunks. Styles keep 'unsafe-inline' because React and
 * next/image set style attributes, which cannot carry a nonce; injected styles cannot run code.
 */
export function buildCsp(nonce: string, isDev: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/** For responses the proxy does not cover (API routes): nothing may run or be framed. */
export const API_CSP = "default-src 'none'; frame-ancestors 'none'";
