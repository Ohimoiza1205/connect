"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ClassTile } from "@/components/app/avatar";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { pairFor } from "@/lib/person-colour";

/**
 * The top of a class, the same height on every tab, so the tabs stay under the finger that
 * presses them. On an assignment the class steps back to one line, so the work comes first.
 */
export function ClassHead(props: {
  id: string;
  name: string;
  line: string;
  action: ReactNode;
  /** The class is meeting now, so joining stays in reach on every tab. */
  live: boolean;
  notices: ReactNode;
}) {
  const path = usePathname();
  const base = `/classes/${props.id}`;
  const small = path.startsWith(`${base}/assignments`);
  if (small) {
    return (
      <header className="space-y-3">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <ClassTile id={props.id} name={props.name} size={32} />
            <h1 className="truncate font-medium">{props.name}</h1>
          </div>
        </div>
        {props.notices}
      </header>
    );
  }
  // The class has a color of its own everywhere; here it fills the top of the page.
  const pair = pairFor(props.id);
  return (
    <header className="space-y-3">
      <div
        className="flex min-h-26 flex-wrap items-end justify-between gap-x-6 gap-y-4 rounded-xl px-5 py-5 sm:min-h-34 sm:px-8 sm:py-7"
        style={{ background: `var(--pair-${pair}-bg)`, color: `var(--pair-${pair}-fg)` }}
      >
        <div className="min-w-0 flex-1 basis-48">
          <h1 className="text-[1.75rem] leading-[1.1] font-semibold tracking-tight wrap-anywhere sm:text-[2.25rem]">
            {props.name}
          </h1>
          {props.line ? <p className="mt-1 font-medium">{props.line}</p> : null}
        </div>
        {props.action ? (
          <div className={cn(!props.live && "max-sm:hidden")}>{props.action}</div>
        ) : null}
      </div>
      {props.notices}
    </header>
  );
}

/** The main thing to do on Stream. On the other tabs something else is, and this steps back. */
export function StartMeeting({ classId }: { classId: string }) {
  const stream = usePathname() === `/classes/${classId}`;
  return (
    <button
      type="submit"
      className={buttonVariants({ size: "lg", variant: stream ? "primary" : "secondary" })}
    >
      Start class meeting
    </button>
  );
}

/**
 * What belongs to one tab and stands under them all: the class code where people are let in
 * (People, and Stream while nobody is), and what the class is about on Stream.
 */
export function ClassIntro(props: {
  id: string;
  description: string | null;
  action: ReactNode;
  code: ReactNode;
  /** A class with students in it: the code moves to People, the posts move up. */
  settled: boolean;
  live: boolean;
}) {
  const path = usePathname();
  const base = `/classes/${props.id}`;
  const stream = path === base;
  const code = props.code && (stream ? !props.settled : path === `${base}/people`);
  const action = stream && !props.live && props.action;
  if (!code && !action && !(stream && props.description)) return null;
  return (
    <div className={cn("space-y-4", action && !code && !props.description && "sm:hidden")}>
      {action ? <div className="sm:hidden">{action}</div> : null}
      {stream && props.description ? (
        <p
          className={cn(
            "max-w-2xl whitespace-pre-wrap text-text-2",
            props.settled && "max-sm:line-clamp-2",
          )}
        >
          {props.description}
        </p>
      ) : null}
      {code ? props.code : null}
    </div>
  );
}
