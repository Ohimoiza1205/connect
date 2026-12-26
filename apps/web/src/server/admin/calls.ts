import "server-only";
import { headers } from "next/headers";
import { auditView } from "../audit";
import { callFilter } from "../ops/call-filter";
import { canStaff } from "../policy/staff";
import { staffZone } from "./audit-log";
import { requireStaff } from "./staff-auth";

type Search = Record<string, string | string[] | undefined>;

/** What every page about calls begins with: who is looking, at which calls and by which clock. */
export async function callsPage(searchParams: Promise<Search>) {
  const staff = await requireStaff("view_analytics");
  await auditView("admin_viewed_calls", staff.id, await headers());
  const sp = await searchParams;
  const one = (key: string) => (Array.isArray(sp[key]) ? sp[key][0] : sp[key]) ?? "";
  return {
    one,
    filter: callFilter(one),
    zone: await staffZone(),
    can: (a: Parameters<typeof canStaff>[1]) => canStaff(staff.role, a).allowed,
  };
}
