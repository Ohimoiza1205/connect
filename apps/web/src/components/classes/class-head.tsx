"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ClassTile } from "@/components/app/avatar";
import { cn } from "@/lib/cn";

/**
 * The top of a class. On an assignment the class steps back to one line, so the work comes
 * first; the class code shows only where people are let in (Stream and People).
 */
export function ClassHead(props: {
  id: string;
  name: string;
  line: string;
  description: string | null;
  action: ReactNode;
  code: ReactNode;
  /** A class with students in it: on a phone the code moves to People, the posts move up. */
  settled: boolean;
  /** The class is meeting now, so joining stays in reach on every tab. */
  live: boolean;
  notices: ReactNode;
}) {
  const path = usePathname();
  const base = `/classes/${props.id}`;
  const small = path.startsWith(`${base}/assignments`);
  const stream = path === base;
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
  return (
    <header className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <span className="sm:hidden">
            <ClassTile id={props.id} name={props.name} size={44} />
          </span>
          <span className="max-sm:hidden">
            <ClassTile id={props.id} name={props.name} size={56} />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl leading-tight font-semibold tracking-tight sm:text-[1.75rem]">
              {props.name}
            </h1>
            <p className="text-text-2">{props.line}</p>
          </div>
        </div>
        {props.action ? (
          <div className={cn(!stream && !props.live && "max-sm:hidden")}>{props.action}</div>
        ) : null}
      </div>
      {props.notices}
      {props.code && (stream || path === `${base}/people`) ? (
        <div className={cn(stream && props.settled && "max-sm:hidden")}>{props.code}</div>
      ) : null}
      {stream && props.description ? (
        <p
          className={cn("whitespace-pre-wrap text-text-2", props.settled && "max-sm:line-clamp-2")}
        >
          {props.description}
        </p>
      ) : null}
    </header>
  );
}
