"use client";

import { Logo } from "@/components/brand/logo";
import { ErrorMessage } from "@/components/error-page";

/** Any page that fails without a closer error page of its own. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5">
      <div className="flex h-14 items-center">
        <Logo />
      </div>
      <div className="flex flex-1 items-center pb-24 sm:justify-center">
        <title>This page did not load | Connect</title>
        <ErrorMessage error={error} retry={retry} />
      </div>
    </main>
  );
}
