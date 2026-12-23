"use client";
import { useEffect } from "react";
import { forgetDrafts } from "@/lib/draft";

/** Someone left for good: what they were writing does not stay behind in this tab. */
export function ForgetDrafts() {
  useEffect(() => forgetDrafts(), []);
  return null;
}
