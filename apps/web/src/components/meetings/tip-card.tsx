import Link from "next/link";
import { dismissTip } from "@/server/actions/meetings";
import type { Tip } from "@/server/tips";

/**
 * A feature tip (D-026): OK closes it, "Don't show tips again" turns tips off for good.
 * Plain and static: no motion, never an upgrade prompt.
 */
export function TipCard({ tip }: { tip: Tip }) {
  return (
    <aside
      aria-labelledby={`tip-${tip.id}`}
      className="rounded-lg border border-accent/40 bg-accent-subtle px-4 py-3"
    >
      <p id={`tip-${tip.id}`} className="font-semibold">
        Tip: {tip.title}
      </p>
      <p className="mt-1 text-sm text-text-2">{tip.body}</p>
      <form action={dismissTip} className="mt-3 flex flex-wrap items-center gap-3">
        <input type="hidden" name="tipId" value={tip.id} />
        <button
          type="submit"
          name="never"
          value="on"
          className="mr-auto h-11 text-sm text-text-2 underline hover:text-text"
        >
          Don&apos;t show tips again
        </button>
        {tip.href ? (
          <Link href={tip.href} className="text-sm font-medium text-accent underline">
            Show me
          </Link>
        ) : null}
        <button
          type="submit"
          className="h-11 rounded-md bg-accent px-4 text-sm font-medium text-on-accent hover:bg-accent-hover"
        >
          OK
        </button>
      </form>
    </aside>
  );
}
