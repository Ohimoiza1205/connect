"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Avatar } from "@/components/app/avatar";
import { AppIcon } from "@/components/app/icons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export type ConversationRow = {
  id: string;
  name: string;
  otherId: string;
  preview: string;
  when: string;
  unread: boolean;
  /** The newest thing is a call that this person missed and has not looked at. */
  missed: boolean;
};

/** Conversations beside the open one on computers; one or the other on phones. */
export function MessagesFrame({
  rows,
  children,
}: {
  rows: ConversationRow[];
  children: ReactNode;
}) {
  const path = usePathname();
  const open = path !== "/messages";
  const Title = open || rows.length === 0 ? "h2" : "h1";
  return (
    <div className="lg:-mt-10 lg:-mb-20 lg:-ml-6 lg:grid lg:h-[calc(100dvh-4rem)] lg:grid-cols-[22rem_minmax(0,1fr)]">
      <section
        aria-labelledby="conv-h"
        className={cn(
          "min-h-0 lg:block lg:overflow-y-auto lg:border-r lg:border-border-subtle lg:pt-8 lg:pr-5 lg:pb-6 lg:pl-3",
          open && "hidden",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {/* On a phone the list is the page itself. */}
          <Title id="conv-h" className="text-[1.75rem] leading-tight font-semibold tracking-tight">
            Messages
          </Title>
          {rows.length > 0 ? (
            <Link
              href="/messages/new"
              className={cn(buttonVariants({ variant: "secondary" }), "min-h-11 px-3.5")}
            >
              <AppIcon name="plus" size={18} />
              Call or write
            </Link>
          ) : null}
        </div>
        {rows.length === 0 ? (
          <p className="mt-3 text-text-2">No conversations yet.</p>
        ) : (
          <ul className="mt-3 space-y-0.5">
            {rows.map((c) => {
              const here = path === `/messages/${c.id}`;
              const unread = c.unread && !here;
              return (
                <li key={c.id}>
                  <Link
                    href={`/messages/${c.id}`}
                    aria-current={here ? "page" : undefined}
                    className={cn(
                      "flex min-h-18 items-center gap-3 rounded-lg px-3 py-2",
                      here ? "bg-surface" : "hover:bg-surface",
                    )}
                  >
                    <Avatar id={c.otherId} name={c.name} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn("truncate", unread ? "font-semibold" : "font-medium")}>
                          {c.name}
                          {unread ? <span className="sr-only"> (new messages)</span> : null}
                        </span>
                        <span className="shrink-0 text-sm text-muted">{c.when}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            "min-w-0 flex-1 truncate text-sm",
                            c.missed && !here
                              ? "font-medium text-danger"
                              : unread
                                ? "font-medium text-text"
                                : "text-text-2",
                          )}
                        >
                          {c.preview}
                        </span>
                        {unread ? (
                          <span
                            aria-hidden="true"
                            className="size-2.5 shrink-0 rounded-full bg-accent"
                          />
                        ) : null}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <div className={cn("min-h-0 min-w-0", "lg:pt-6 lg:pb-5 lg:pl-8", !open && "mt-10 lg:mt-0")}>
        {children}
      </div>
    </div>
  );
}

/** Beside the list there is room for a conversation, so the newest one opens by itself. */
export function OpenNewest({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) router.replace(`/messages/${id}`);
  }, [id, router]);
  return null;
}
