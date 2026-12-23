import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { accountsEnv } from "@/lib/env";

/** One Prisma client per server process (kept across hot reloads in development). */
const globalForDb = globalThis as unknown as { connectDb?: PrismaClient };

export function db(): PrismaClient {
  if (!globalForDb.connectDb) {
    const adapter = new PrismaPg({
      connectionString: accountsEnv().DATABASE_URL,
      max: 15,
      // A full or unreachable database gives an error page in seconds, not a page that never loads.
      connectionTimeoutMillis: 5_000,
      statement_timeout: 30_000,
      idle_in_transaction_session_timeout: 30_000,
    });
    globalForDb.connectDb = new PrismaClient({ adapter });
  }
  return globalForDb.connectDb;
}
