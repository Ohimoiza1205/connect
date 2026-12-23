"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore, useTransition } from "react";

const never = () => () => {};

/** When the status was checked, in the visitor's own time, with a way to check again. */
export function CheckedAt({ at }: { at: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const local = useSyncExternalStore(
    never,
    () => new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" }),
    () => new Date(at).toUTCString(),
  );
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3 text-text-2">
      <p>
        Checked <time dateTime={at}>{local}</time>
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(() => router.refresh())}
        className="site-button site-button-quiet"
      >
        {pending ? "Checking..." : "Check again"}
      </button>
    </div>
  );
}
