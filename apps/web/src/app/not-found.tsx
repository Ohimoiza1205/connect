import "@fontsource/instrument-serif/400-italic.css";
import type { Metadata } from "next";
import { LostConnection } from "@/components/landing/lost-connection";

export const metadata: Metadata = {
  title: "Page not found",
};

/** The 404 page for any address that does not exist (D-031). */
export default function NotFound() {
  return <LostConnection />;
}
