// Create the first Connect Admin owner invitation and print its link.
//
//   npm run admin:invite-owner -w @connect/web -- you@example.com
//
// Run it on a machine you control. The link works once, for 72 hours. Opening it sets up the
// authenticator app. Refuses when an owner already exists, unless --force is added: that is how the
// owner sets up a new authenticator after losing the old one (docs/RUNBOOKS.md section 11).
import { createHash, randomBytes } from "node:crypto";
import path from "node:path";
import pg from "pg";

try {
  process.loadEnvFile(path.join(import.meta.dirname, "..", ".env.local"));
} catch {
  // Variables may come from the environment instead.
}

const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run admin:invite-owner -w @connect/web -- you@example.com");
  process.exit(1);
}
const { DATABASE_URL, APP_URL = "http://localhost:3000" } = process.env;
if (!DATABASE_URL) {
  console.error("DATABASE_URL is not set. See docs/DEVELOPMENT.md.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: DATABASE_URL });
await client.connect();
try {
  const owners = await client.query(
    `SELECT count(*)::int AS n FROM "staff_member" WHERE role = 'owner' AND "removedAt" IS NULL`,
  );
  if (owners.rows[0].n > 0 && !process.argv.includes("--force")) {
    console.error(
      "An owner already exists. If you are the owner and lost your authenticator, run this again\n" +
        "with your own address and --force at the end. The old authenticator then stops working.",
    );
    process.exit(1);
  }
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await client.query(
    `INSERT INTO "staff_invite" (id, email, role, "tokenHash", "expiresAt")
     VALUES ($1, $2, 'owner', $3, now() + interval '72 hours')`,
    [`inv_${randomBytes(12).toString("hex")}`, email, tokenHash],
  );
  await client.query(
    `INSERT INTO "audit_event" (id, action, "actorKind", meta) VALUES ($1, 'staff_invited', 'system', $2)`,
    [
      `aud_${randomBytes(12).toString("hex")}`,
      JSON.stringify({ email, role: "owner", via: "script" }),
    ],
  );
  console.log(`Owner invitation for ${email}. Open this link within 72 hours:\n`);
  console.log(`${APP_URL}/admin/invite/${token}\n`);
} finally {
  await client.end();
}
