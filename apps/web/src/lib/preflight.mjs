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
      problems.push(`${name} is not a valid address`);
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

  if (env.EMAIL_TRANSPORT === "outbox") problems.push("EMAIL_TRANSPORT=outbox sends no email");
  need("SMTP_URL", "sign-in codes are sent by email");

  const lk = ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"];
  for (const n of lk) need(n, "video calls need a LiveKit server");
  const live = url("LIVEKIT_URL");
  if (live && live.protocol !== "wss:") problems.push("LIVEKIT_URL must start with wss://");
  for (const n of ["LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"]) {
    if (DEV_VALUES.includes(env[n])) problems.push(`${n} is the development value`);
  }

  need("COLLAB_URL", "whiteboards need the sync server");
  const collab = url("COLLAB_URL");
  if (collab && collab.protocol !== "wss:") problems.push("COLLAB_URL must start with wss://");

  if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) {
    problems.push("set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET together, or neither");
  }
  return problems;
}
