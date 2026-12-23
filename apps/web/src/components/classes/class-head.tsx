"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ClassTile } from "@/components/app/avatar";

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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          <ClassTile id={props.id} name={props.name} size={56} />
          <div className="min-w-0">
            <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">
              {props.name}
            </h1>
            <p className="text-text-2">{props.line}</p>
          </div>
        </div>
        {props.action}
      </div>
      {props.notices}
      {stream || path === `${base}/people` ? props.code : null}
      {stream && props.description ? (
        <p className="whitespace-pre-wrap text-text-2">{props.description}</p>
      ) : null}
    </header>
  );
}
