import { LostConnection } from "@/components/site/lost-connection";

/**
 * A product or a policy that does not exist. The layout around it already has the header, and the
 * page that was asked for gives the title.
 */
export default function SiteNotFound() {
  return <LostConnection />;
}
