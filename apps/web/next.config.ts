import type { NextConfig } from "next";
import { API_CSP } from "./src/lib/csp";

const isDev = process.env.NODE_ENV === "development";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // Camera and microphone are allowed only for our own origin (meetings, Phase 08).
  {
    key: "Permissions-Policy",
    value:
      "camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // The whiteboard binding ships as TypeScript source from packages/whiteboard-sync (D-029).
  transpilePackages: ["@connect/whiteboard-sync"],
  // forbidden() for staff without permission in Connect Admin (Phase 06, ADM-AC-03).
  experimental: { authInterrupts: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      // Pages get their policy (with a nonce) from src/proxy.ts. API responses get a strict one.
      { source: "/api/(.*)", headers: [{ key: "Content-Security-Policy", value: API_CSP }] },
      // The small program that shows call alerts: always the newest one, and it may load nothing.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Security-Policy", value: API_CSP },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
      // Website pictures and video: file names change when the content does.
      ...["/media/:path*", "/backgrounds/:path*"].map((source) => ({
        source,
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" },
        ],
      })),
      // Connect Admin is never indexed or cached by shared caches (ADM-AC-05).
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      {
        source: "/.well-known/(.*)",
        headers: [{ key: "Content-Security-Policy", value: API_CSP }],
      },
    ];
  },
};

export default nextConfig;
