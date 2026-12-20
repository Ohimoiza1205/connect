import { connection } from "next/server";
import { serverEnv } from "@/lib/env";

/**
 * security.txt (RFC 9116). Contact points to an email when one is configured, and always to the
 * Security page, which explains how to report. Expires is kept under a year, as the RFC advises.
 */
export async function GET() {
  await connection();
  const env = serverEnv();
  const base = env.APP_URL.replace(/\/$/, "");
  const expires = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000);
  const email = env.SECURITY_EMAIL ?? env.CONTACT_EMAIL;
  const lines = [
    ...(email ? [`Contact: mailto:${email}`] : []),
    `Contact: ${base}/security#report`,
    `Expires: ${expires.toISOString().replace(/\.\d{3}Z$/, "Z")}`,
    `Policy: ${base}/security#report`,
    "Preferred-Languages: en",
    `Canonical: ${base}/.well-known/security.txt`,
  ];
  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
