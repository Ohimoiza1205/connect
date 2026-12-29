import "server-only";
import { headers } from "next/headers";
import { googleEnv } from "@/lib/env";
import { appOrigins, originInUse } from "@/lib/front";

/**
 * Whether "Continue with Google" works for this visitor. Google always sends people back to
 * APP_URL, so at our other address (D-102) the button would end in an error.
 */
export async function googleHere(): Promise<boolean> {
  return googleEnv() !== null && originInUse(await headers()) === appOrigins()[0];
}
