import type { Prisma } from "@/generated/prisma/client";

/**
 * The only fields about people that the admin console reads (ADM-AC-07): account metadata, no
 * tokens, codes, full IP addresses or content. Checked by content-boundary.test.ts.
 */
export const USER_LIST_FIELDS = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  status: true,
  createdAt: true,
  onboardedAt: true,
  deletionRequestedAt: true,
  deletionByStaff: true,
} as const satisfies Prisma.UserSelect;

export const USER_DETAIL_FIELDS = {
  ...USER_LIST_FIELDS,
  isMinor: true,
  photoOff: true,
  guardianWithdrawnAt: true,
  timeZone: true,
  language: true,
  updatedAt: true,
  accounts: { select: { providerId: true, createdAt: true } },
  sessions: {
    select: { id: true, createdAt: true, updatedAt: true, expiresAt: true, userAgent: true },
    orderBy: { updatedAt: "desc" },
  },
  policyAcceptances: {
    select: { policy: true, version: true, acceptedAt: true },
    orderBy: { acceptedAt: "desc" },
  },
  guardianRequests: {
    select: { createdAt: true, expiresAt: true, decidedAt: true, decision: true, closedAt: true },
    orderBy: { createdAt: "desc" },
  },
} as const satisfies Prisma.UserSelect;
