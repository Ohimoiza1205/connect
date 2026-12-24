// Production settings check (Phase 19 prep, D-040). Plain JavaScript so the server can run it
// before the app starts: `npm run preflight -w @connect/web`. Types in preflight.d.mts.

const DEV_VALUES = ["devkey", "secret", "connect_dev_only", "changeme", "password"];

/** Problems that would make a public server unsafe or broken. Empty when ready. */
export function productionProblems(env) {
  const problems = [];
  const need = (name, why) => {
    if (!env[name]) problems.push(`${name} is not set: ${why}`);
  };
  const url = (name) => {
    try {
      return env[name] ? new URL(env[name]) : null;
    } catch {
      // A "/" or "#" in a password breaks the address. Never print the value: it holds the password.
      problems.push(
        `${name} is not a valid address` +
          (/^(DATABASE|SMTP)_URL$/.test(name)
            ? ": use only letters and digits in the password, or write other characters as %XX"
            : ""),
      );
      return null;
    }
  };

  const app = url("APP_URL");
  need("APP_URL", "the public address people use");
  if (app && app.protocol !== "https:") problems.push("APP_URL must start with https://");
  if (app && ["localhost", "127.0.0.1"].includes(app.hostname)) {
    problems.push("APP_URL points at this computer, not a public address");
  }

  need("DATABASE_URL", "the database");
  const database = url("DATABASE_URL");
  if (database && !/^postgres(ql)?:$/.test(database.protocol)) {
    problems.push("DATABASE_URL must start with postgresql://");
  }
  if (database && DEV_VALUES.includes(decodeURIComponent(database.password))) {
    problems.push("DATABASE_URL has a development password");
  }
  for (const name of ["BETTER_AUTH_SECRET", "COLLAB_SECRET", "JOBS_SECRET"]) {
    need(name, "make one with: openssl rand -base64 32");
    const v = env[name];
    if (v && v.length < 32) problems.push(`${name} must be at least 32 characters`);
    if (v && DEV_VALUES.includes(v)) problems.push(`${name} is a development value`);
  }
  const secrets = ["BETTER_AUTH_SECRET", "COLLAB_SECRET", "JOBS_SECRET"].map((n) => env[n]);
  if (secrets.every(Boolean) && new Set(secrets).size !== secrets.length) {
    problems.push("BETTER_AUTH_SECRET, COLLAB_SECRET and JOBS_SECRET must all be different");
  }

  const actions = env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY;
  need("NEXT_SERVER_ACTIONS_ENCRYPTION_KEY", "make one with: openssl rand -base64 32");
  if (actions && Buffer.from(actions, "base64").length !== 32) {
    problems.push("NEXT_SERVER_ACTIONS_ENCRYPTION_KEY must come from: openssl rand -base64 32");
  }

  if (env.EMAIL_TRANSPORT === "outbox") problems.push("EMAIL_TRANSPORT=outbox sends no email");
  need("SMTP_URL", "sign-in codes are sent by email");
  const smtp = url("SMTP_URL");
  if (smtp && !["smtp:", "smtps:"].includes(smtp.protocol)) {
    problems.push("SMTP_URL must start with smtps:// or smtp://");
  }
  if (smtp && ["localhost", "127.0.0.1"].includes(smtp.hostname)) {
    problems.push("SMTP_URL points at this computer, not a mail server");
  }
  if (smtp?.hostname === "smtp.gmail.com" && !env.EMAIL_DAILY_LIMIT) {
    problems.push(
      "EMAIL_DAILY_LIMIT is not set: Gmail stops sending after 500 emails a day, use 450",
    );
  }

  const lk = ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"];
  for (const n of lk) need(n, "video calls need a LiveKit server");
  const live = url("LIVEKIT_URL");
  if (live && live.protocol !== "wss:") problems.push("LIVEKIT_URL must start with wss://");
  for (const n of ["LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"]) {
    if (DEV_VALUES.includes(env[n])) problems.push(`${n} is the development value`);
  }

  need("CLAMAV_URL", "uploads must be checked for viruses");
  const scanner = url("CLAMAV_URL");
  if (scanner && scanner.protocol !== "tcp:") problems.push("CLAMAV_URL must start with tcp://");

  need("COLLAB_URL", "whiteboards need the sync server");
  const collab = url("COLLAB_URL");
  if (collab && collab.protocol !== "wss:") problems.push("COLLAB_URL must start with wss://");

  for (const name of ["APP_DOMAIN", "COLLAB_DOMAIN"]) {
    if (env[name] && !/^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(env[name])) {
      problems.push(
        `${name} must be only a name, like 203-0-113-7.sslip.io: no https://, no slash`,
      );
    }
  }
  if (app && ["http", "https"].includes(app.hostname)) {
    problems.push("APP_URL has https:// twice: APP_DOMAIN must be only the name");
  }
  if (app && collab && app.host === collab.host) {
    problems.push("APP_DOMAIN and COLLAB_DOMAIN must be two different names");
  }
  if (smtp && /^APP_?PASSWORD$/i.test(smtp.password)) {
    problems.push("SMTP_URL has no real password yet: it still has the example");
  }
  const [open, closed] = [env.PUSH_PUBLIC_KEY, env.PUSH_PRIVATE_KEY];
  if (Boolean(open) !== Boolean(closed)) {
    problems.push("set PUSH_PUBLIC_KEY and PUSH_PRIVATE_KEY together, or neither");
  } else if (open && !(/^[\w-]{87}$/.test(open) && /^[\w-]{43}$/.test(closed))) {
    problems.push("the two PUSH keys must be copied whole from: npm run push:keys");
  }

  if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) {
    problems.push("set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET together, or neither");
  }
  return problems;
}
