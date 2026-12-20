import { z } from "zod";

/**
 * Server environment variables, validated once at startup. Add every new variable here and to
 * `.env.example`. Never import this module from client components: it may hold secrets.
 */
const optionalEmail = z.preprocess((v) => (v === "" ? undefined : v), z.email().optional());

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url().default("http://localhost:3000"),
  APP_VERSION: z.string().min(1).default("0.1.0"),
  // Public contact addresses shown on the website (D-OPEN-16 resolved: the project's own
  // mailbox). SECURITY_EMAIL falls back to CONTACT_EMAIL. An empty value counts as unset.
  CONTACT_EMAIL: optionalEmail.default("joinconnect.team@gmail.com"),
  SECURITY_EMAIL: optionalEmail,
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
