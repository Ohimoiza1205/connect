import { headers } from "next/headers";
import { throughFront } from "@/lib/front";
import { CountVisits } from "./count-visits";

/** Vercel only serves its counter at the front door (D-102), so nothing is loaded elsewhere. */
export async function Visits() {
  return throughFront(await headers()) ? <CountVisits /> : null;
}
