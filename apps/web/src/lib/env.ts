import { z } from "zod";

/**
 * Server environment variables, validated once on first use. Add every new variable here and to
 * `.env.example`. Never import this module from client components: it holds secrets.
 */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" ? undefined : v), schema.optional());

const optionalEmail = optional(z.email());

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_URL: z.url().default("http://localhost:3000"),
    APP_VERSION: z.string().min(1).default("0.1.0"),
    // Public contact addresses shown on the website (D-OPEN-16 resolved: the project's own
    // mailbox). SECURITY_EMAIL falls back to CONTACT_EMAIL. An empty value counts as unset.
    CONTACT_EMAIL: optionalEmail.default("joinconnect.team@gmail.com"),
    SECURITY_EMAIL: optionalEmail,

    // Accounts (Phase 05)
    DATABASE_URL: optional(z.url()),
    /** Signs session cookies and tokens. At least 32 random characters. */
    BETTER_AUTH_SECRET: optional(z.string().min(32)),
    /** smtp: real email. outbox: write emails to a local file (local development and tests only). */
    EMAIL_TRANSPORT: z.enum(["smtp", "outbox"]).default("smtp"),
    SMTP_URL: optional(z.url()),
    EMAIL_FROM: z.string().min(3).default("Connect <joinconnect.team@gmail.com>"),
    GOOGLE_CLIENT_ID: optional(z.string().min(1)),
    GOOGLE_CLIENT_SECRET: optional(z.string().min(1)),

    // Connect Admin (Phase 06). Comma-separated addresses or IPv4 prefixes such as "203.0.113.".
    // Read directly by src/proxy.ts; listed here so a typo is caught at start-up.
    ADMIN_IP_ALLOWLIST: optional(z.string().min(1)),

    // Video calls (Phase 08): a LiveKit server. Locally `livekit-server --dev` uses
    // ws://localhost:7880 with key "devkey" and secret "secret". Set all three or none.
    LIVEKIT_URL: optional(z.url()),
    LIVEKIT_API_KEY: optional(z.string().min(3)),
    LIVEKIT_API_SECRET: optional(z.string().min(6)),
  })
  .superRefine((env, ctx) => {
    // The outbox is allowed for local production builds (end-to-end tests), never on a real host.
    // An invalid APP_URL is reported by its own rule, so only read the host when it parses.
    const host = URL.canParse(env.APP_URL) ? new URL(env.APP_URL).hostname : "";
    const local = ["localhost", "127.0.0.1"].includes(host);
    if (env.NODE_ENV === "production" && env.EMAIL_TRANSPORT === "outbox" && !local) {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_TRANSPORT"],
        message: "the outbox transport is only for local development and tests",
      });
    }
    const lk = [env.LIVEKIT_URL, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET].filter(Boolean);
    if (lk.length !== 0 && lk.length !== 3) {
      ctx.addIssue({
        code: "custom",
        path: ["LIVEKIT_URL"],
        message: "set LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET together, or none",
      });
    }
    if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) {
      ctx.addIssue({
        code: "custom",
        path: ["GOOGLE_CLIENT_SECRET"],
        message: "set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither",
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment variables. ${problems}`);
  }
  return result.data;
}

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}

/** Values that accounts need. Throws a clear error when the database or secret is missing. */
export function accountsEnv() {
  const env = serverEnv();
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not set. See docs/DEVELOPMENT.md.");
  if (!env.BETTER_AUTH_SECRET) {
    throw new Error("BETTER_AUTH_SECRET is not set. See docs/DEVELOPMENT.md.");
  }
  return { ...env, DATABASE_URL: env.DATABASE_URL, BETTER_AUTH_SECRET: env.BETTER_AUTH_SECRET };
}

/** LiveKit settings, or null when video calls are not configured on this server. */
export function mediaEnv() {
  const env = serverEnv();
  if (!env.LIVEKIT_URL || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) return null;
  return { url: env.LIVEKIT_URL, apiKey: env.LIVEKIT_API_KEY, apiSecret: env.LIVEKIT_API_SECRET };
}
