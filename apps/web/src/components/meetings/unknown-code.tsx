"use client";
import { usePathname } from "next/navigation";
import { JoinForm } from "@/components/site/join-form";

/** The code that was not found, to look at once more and put right. */
export function UnknownCode() {
  const code = decodeURIComponent(usePathname().split("/")[2] ?? "").slice(0, 60);
  return (
    <>
      <p className="mt-2 mb-5 text-text-2">
        No meeting has the code <span className="font-medium text-text wrap-anywhere">{code}</span>.
        Is one letter different?
      </p>
      <JoinForm typed={code} />
    </>
  );
}
