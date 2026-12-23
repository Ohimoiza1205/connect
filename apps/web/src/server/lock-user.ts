import "server-only";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Hold one account until the end of the transaction. Decisions about whether someone may use
 * Connect (staff, a parent, the clean-up) read first and then write, so they take turns.
 */
export const lockUser = (tx: Prisma.TransactionClient, userId: string) =>
  tx.$queryRaw`SELECT "id" FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
