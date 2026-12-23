"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A to-do from a meeting, ticked off where it is seen. It stays in place, crossed out, until the
 * page is next opened, so a slip of the finger is undone with the same press.
 */
export function TodoRow({
  id,
  title,
  from,
  href,
  due,
  late,
}: {
  id: string;
  title: string;
  from: string;
  href: string;
  due: string | null;
  late: boolean;
}) {
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  async function tick(next: boolean) {
    setDone(next);
    setFailed(false);
    const res = await fetch("/api/me/todos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: next ? "done" : "undo" }),
    }).catch(() => null);
    if (res?.ok) return;
    setDone(!next);
    setFailed(true);
    // It may have been deleted meanwhile: show what is true now.
    if (res?.status === 404) router.refresh();
  }
  return (
    <div className="-mx-3 flex min-h-15 items-center rounded-md pr-3 hover:bg-surface">
      <label className="grid h-12 w-[3.125rem] shrink-0 cursor-pointer place-items-center">
        <input
          type="checkbox"
          checked={done}
          onChange={(e) => void tick(e.target.checked)}
          className="size-5.5 accent-accent"
        />
        <span className="sr-only">Done: {title}</span>
      </label>
      <Row href={href}>
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate font-medium", done && "text-text-2 line-through")}>
            {title}
          </span>
          <span role="status" className="block truncate text-sm text-text-2">
            {failed ? "Not saved. Check your connection." : `From ${from}`}
          </span>
        </span>
        {due && !done ? (
          <span
            className={cn("text-right text-sm", late ? "font-medium text-danger" : "text-text-2")}
          >
            {late ? `Was due ${due}` : `By ${due}`}
          </span>
        ) : null}
      </Row>
    </div>
  );
}

/** The meeting it came from, unless this person can no longer open it. */
function Row({ href, children }: { href: string; children: ReactNode }) {
  const className = "flex min-w-0 flex-1 items-center gap-4 py-2";
  return href ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}
