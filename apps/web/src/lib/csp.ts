/**
 * Content Security Policy (SEC-30). Scripts need the per-request nonce; 'strict-dynamic' lets
 * those trusted scripts load the app's own chunks. Styles keep 'unsafe-inline' because React and
 * next/image set style attributes, which cannot carry a nonce; injected styles cannot run code.
 */
export function buildCsp(
  nonce: string,
  isDev: boolean,
  mediaServer?: string,
  collabServer?: string,
  appUrl?: string,
): string {
  // Safari upgrades http://localhost too, and then loads neither styles nor scripts.
  const upgrade = !isDev && !appUrl?.startsWith("http://");
  return [
    "default-src 'self'",
    // 'wasm-unsafe-eval' lets the background-effects model (WebAssembly, served from our own
    // site) compile. It does not allow eval of JavaScript.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self'${mediaOrigins(mediaServer)}${mediaOrigins(collabServer)}`,
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
    ...(upgrade ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/** For responses the proxy does not cover (API routes): nothing may run or be framed. */
export const API_CSP = "default-src 'none'; frame-ancestors 'none'";

/**
 * The LiveKit server (or the whiteboard sync server) the browser talks to (signalling over WebSocket, plus HTTPS for region
 * checks). Only a valid ws, wss, http or https origin is added; anything else adds nothing.
 */
export function mediaOrigins(url: string | undefined): string {
  if (!url || !URL.canParse(url)) return "";
  const u = new URL(url);
  if (!["ws:", "wss:", "http:", "https:"].includes(u.protocol)) return "";
  const secure = u.protocol === "wss:" || u.protocol === "https:";
  const host = u.host;
  return secure ? ` wss://${host} https://${host}` : ` ws://${host} http://${host}`;
}
