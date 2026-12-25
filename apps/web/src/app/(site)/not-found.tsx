import type { Metadata } from "next";
import { LostConnection } from "@/components/site/lost-connection";

export const metadata: Metadata = { title: "Page not found" };

/** A product or a policy that does not exist. The layout around it already has the header. */
export default function SiteNotFound() {
  return <LostConnection />;
}
