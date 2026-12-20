import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { accountsEnv } from "@/lib/env";

/** One Prisma client per server process (kept across hot reloads in development). */
const globalForDb = globalThis as unknown as { connectDb?: PrismaClient };

export function db(): PrismaClient {
  if (!globalForDb.connectDb) {
    const adapter = new PrismaPg({ connectionString: accountsEnv().DATABASE_URL });
    globalForDb.connectDb = new PrismaClient({ adapter });
  }
  return globalForDb.connectDb;
}
