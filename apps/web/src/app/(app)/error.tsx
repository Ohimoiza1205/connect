"use client";
import { ErrorMessage } from "@/components/error-page";

/** A page that fails keeps the menu, so everything else stays one press away. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <title>This page did not load | Connect</title>
      <ErrorMessage error={error} retry={retry} />
    </>
  );
}
