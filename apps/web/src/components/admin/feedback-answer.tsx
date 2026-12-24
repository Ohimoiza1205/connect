"use client";
import { feedbackAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { useAdminForm } from "./action-form";

/** Answer someone's feedback by email, or settle it without one. */
export function FeedbackAnswer({
  id,
  name,
}: {
  id: string;
  /** Null when there is nobody to answer. */
  name: string | null;
}) {
  const { props, state, pending } = useAdminForm(feedbackAction);
  return (
    <form {...props}>
      <input type="hidden" name="feedback" value={id} />
      {name === null ? null : (
        <>
          <label htmlFor={`answer-${id}`} className="mb-1.5 block text-sm font-medium">
            Answer {name} by email (optional)
          </label>
          <textarea
            id={`answer-${id}`}
            name="answer"
            rows={2}
            maxLength={4000}
            className="mb-3 w-full rounded-md border border-border-strong bg-raised px-3 py-2 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
          />
        </>
      )}
      <div className="flex flex-wrap gap-3">
        {name === null ? null : (
          <Button type="submit" name="do" value="answer" aria-disabled={pending}>
            Send answer
          </Button>
        )}
        <Button type="submit" name="do" value="close" variant="secondary" aria-disabled={pending}>
          Done
        </Button>
      </div>
      {state.error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
