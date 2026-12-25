import { SteadyForm } from "@/components/ui/steady-form";
import Link from "next/link";
import { dismissTip } from "@/server/actions/meetings";
import type { Tip } from "@/server/tips";

/**
 * A feature tip (D-026): OK closes it, "Don't show tips again" turns tips off for good.
 * Plain and static: no motion, never an upgrade prompt.
 */
export function TipCard({ tip }: { tip: Tip }) {
  return (
    <aside aria-labelledby={`tip-${tip.id}`} className="border-t border-border-subtle pt-5">
      <p id={`tip-${tip.id}`} className="font-semibold">
        {tip.title}
      </p>
      <p className="mt-1 text-sm text-text-2">{tip.body}</p>
      <SteadyForm action={dismissTip} className="mt-2 flex flex-wrap items-center gap-x-5">
        <input type="hidden" name="tipId" value={tip.id} />
        <button
          type="submit"
          name="never"
          value="on"
          className="order-last h-11 text-sm text-text-2 hover:text-text hover:underline"
        >
          No more tips
        </button>
        {tip.href ? (
          <Link
            href={tip.href}
            className="inline-flex h-11 items-center font-medium text-accent hover:underline"
          >
            Show me
          </Link>
        ) : null}
        <button type="submit" className="h-11 font-medium text-accent hover:underline">
          OK
        </button>
      </SteadyForm>
    </aside>
  );
}
