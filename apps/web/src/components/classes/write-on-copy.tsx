"use client";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { ActionForm, type FormResult } from "./action-form";

/** A worksheet is for writing on: each student has a copy of their own (D-071). */
export function WriteOnCopy({
  action,
  title,
  copy,
}: {
  action: (prev: FormResult) => Promise<FormResult>;
  title: string;
  /** Their copy, when it is part of their work already. */
  copy: string | null;
}) {
  if (copy)
    return (
      <Link href={`/boards/${copy}`} className={buttonVariants({ className: "min-h-11" })}>
        Open your copy<span className="sr-only"> of {title}</span>
      </Link>
    );
  return (
    <ActionForm action={action} className="space-y-2">
      <Button type="submit" className="min-h-11">
        Write on your copy<span className="sr-only"> of {title}</span>
      </Button>
    </ActionForm>
  );
}
