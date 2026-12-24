import "server-only";

/** A photo as an answer: never sniffed, never run, never kept by anything but this browser. */
export const photoAnswer = (data: Uint8Array, seconds: number) =>
  new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(data.length),
      "Cache-Control": seconds > 0 ? `private, max-age=${seconds}` : "private, no-store",
      Vary: "Cookie",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
