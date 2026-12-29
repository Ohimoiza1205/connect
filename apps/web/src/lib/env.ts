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
    /**
     * A front door (D-102): a service that hands requests on to this server under the address in
     * APP_URL. OTHER_APP_URL is this server's own address, which keeps working. Read by front.ts.
     */
    OTHER_APP_URL: optional(z.url()),
    FRONT_SECRET: optional(z.string().min(32)),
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
    /**
     * The most emails the mail account may send in 24 hours (Gmail: 500). Set it a little lower: at
     * the limit other email waits, and a fifth is always kept for sign-in codes. Unset: no limit.
     */
    EMAIL_DAILY_LIMIT: optional(z.coerce.number().int().min(20)),
    EMAIL_FROM: z.string().min(3).default("Connect <joinconnect.team@gmail.com>"),
    GOOGLE_CLIENT_ID: optional(z.string().min(1)),
    GOOGLE_CLIENT_SECRET: optional(z.string().min(1)),

    // Connect Admin (Phase 06). Comma-separated addresses or IPv4 prefixes such as "203.0.113.".
    // Read directly by src/proxy.ts; listed here so a typo is caught at start-up.
    ADMIN_IP_ALLOWLIST: optional(z.string().min(1)),

    /**
     * How many proxies of ours sit in front of the app (Caddy: 1). The visitor's address is read
     * that many places from the right of X-Forwarded-For; everything further left can be made up
     * by the visitor. Read by src/server/ip.ts.
     */
    TRUSTED_PROXY_COUNT: optional(z.coerce.number().int().min(1).max(5)),

    // Video calls (Phase 08): a LiveKit server. Locally `livekit-server --dev` uses
    // ws://localhost:7880 with key "devkey" and secret "secret". Set all three or none.
    LIVEKIT_URL: optional(z.url()),
    LIVEKIT_API_KEY: optional(z.string().min(3)),
    LIVEKIT_API_SECRET: optional(z.string().min(6)),
    /** Video minutes a month before calls stop. Only needed when the plan is not the free one. */
    LIVEKIT_MONTHLY_MINUTES: optional(z.coerce.number().int().positive()),

    // Whiteboards (Phase 09): the sync server in apps/collab. COLLAB_URL is the WebSocket address
    // browsers use; COLLAB_SECRET (32+ characters) is shared with that server. Set both or none.
    COLLAB_URL: optional(z.url()),
    COLLAB_SECRET: optional(z.string().min(32)),
    /** Where this app reaches the sync server for internal requests. Defaults to COLLAB_URL. */
    COLLAB_INTERNAL_URL: optional(z.url()),

    // Call alerts (D-059): this server's own keys for Web Push, from `npm run push:keys`. Set both
    // or none. Without them nothing about alerts is shown.
    PUSH_PUBLIC_KEY: optional(z.string().regex(/^[\w-]{87}$/)),
    PUSH_PRIVATE_KEY: optional(z.string().regex(/^[\w-]{43}$/)),

    /** The virus scanner for uploads (D-080): ClamAV's clamd, for example tcp://clamav:3310. */
    CLAMAV_URL: optional(z.url({ protocol: /^tcp$/ })),

    // Background jobs (Phase 13): reminders and clean-up run when something calls
    // POST /api/jobs/tick with this secret (the `npm run worker` loop, or a scheduler).
    JOBS_SECRET: optional(z.string().min(32)),
    /** Set by deploy/compose.yml, which makes backups: Admin raises an alert when there are none. */
    BACKUPS_EXPECTED: optional(z.literal("1")),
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
    if (Boolean(env.FRONT_SECRET) !== Boolean(env.OTHER_APP_URL)) {
      ctx.addIssue({
        code: "custom",
        path: ["OTHER_APP_URL"],
        message: "set both OTHER_APP_URL and FRONT_SECRET, or neither",
      });
    }
    if (Boolean(env.COLLAB_URL) !== Boolean(env.COLLAB_SECRET)) {
      ctx.addIssue({
        code: "custom",
        path: ["COLLAB_URL"],
        message: "set both COLLAB_URL and COLLAB_SECRET, or neither",
      });
    }
    if (Boolean(env.PUSH_PUBLIC_KEY) !== Boolean(env.PUSH_PRIVATE_KEY)) {
      ctx.addIssue({
        code: "custom",
        path: ["PUSH_PUBLIC_KEY"],
        message: "set both PUSH_PUBLIC_KEY and PUSH_PRIVATE_KEY, or neither",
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

/**
 * The keys for "Continue with Google", or null when it cannot work here. Google only sends people
 * back to an address that was written down there before, so a free quick tunnel, which has another
 * address after every start, goes without the button instead of showing Google's error page.
 */
export function googleEnv(env: ServerEnv = serverEnv()) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return null;
  if (new URL(env.APP_URL).hostname.endsWith(".trycloudflare.com")) return null;
  return { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET };
}

/** LiveKit settings, or null when video calls are not configured on this server. */
export function mediaEnv() {
  const env = serverEnv();
  if (!env.LIVEKIT_URL || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) return null;
  return { url: env.LIVEKIT_URL, apiKey: env.LIVEKIT_API_KEY, apiSecret: env.LIVEKIT_API_SECRET };
}

/** The keys for call alerts, or null when they are not set up on this server. */
export function pushEnv() {
  const env = serverEnv();
  if (!env.PUSH_PUBLIC_KEY || !env.PUSH_PRIVATE_KEY) return null;
  return { publicKey: env.PUSH_PUBLIC_KEY, privateKey: env.PUSH_PRIVATE_KEY };
}

/** Where the virus scanner listens, or null when this server has none. */
export function scannerEnv() {
  const { CLAMAV_URL } = serverEnv();
  if (!CLAMAV_URL) return null;
  const { hostname, port } = new URL(CLAMAV_URL);
  return { host: hostname, port: Number(port) || 3310 };
}

/** Whiteboard sync server settings, or null when whiteboards are not configured. */
export function collabEnv() {
  const env = serverEnv();
  if (!env.COLLAB_URL || !env.COLLAB_SECRET) return null;
  const internal = new URL(env.COLLAB_INTERNAL_URL ?? env.COLLAB_URL);
  if (internal.protocol === "ws:") internal.protocol = "http:";
  if (internal.protocol === "wss:") internal.protocol = "https:";
  return { url: env.COLLAB_URL, secret: env.COLLAB_SECRET, internalUrl: internal.origin };
}
