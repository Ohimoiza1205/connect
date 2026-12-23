"use client";
import { firstName } from "@/lib/names";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Avatar } from "@/components/app/avatar";
import { AppIcon } from "@/components/app/icons";

export type StackPerson = {
  id: string;
  name: string;
  /** What the teacher still has to do or knows about this student's work. */
  state: "to_grade" | "returned" | "missing" | "waiting";
  text: string;
};

/**
 * The class as a row of faces across the top of grading: who is waiting, who is done, and where
 * you are. Any face opens that student's work.
 */
export function GradingStack({
  people,
  current,
  base,
}: {
  people: StackPerson[];
  current: string;
  base: string;
}) {
  const here = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    here.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [current]);
  return (
    <nav aria-label="Students" className="-mx-1 overflow-x-auto">
      <ul className="flex gap-1 p-1">
        {people.map((p) => {
          const on = p.id === current;
          return (
            <li key={p.id}>
              <Link
                ref={on ? here : undefined}
                href={`${base}/students/${p.id}`}
                aria-current={on ? "page" : undefined}
                aria-label={`${p.name}, ${p.text}`}
                title={`${p.name}, ${p.text}`}
                className={`flex w-19 flex-col items-center gap-1 rounded-lg px-1 pt-2 pb-1.5 ${on ? "bg-accent-subtle" : "hover:bg-surface"}`}
              >
                <span className="relative">
                  <Avatar
                    id={p.id}
                    name={p.name}
                    size={40}
                    className={p.state === "waiting" || p.state === "missing" ? "opacity-55" : ""}
                  />
                  {p.state === "to_grade" ? (
                    <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full border-2 border-bg bg-accent" />
                  ) : p.state === "returned" ? (
                    <span className="absolute -right-1 -bottom-1 grid size-4.5 place-items-center rounded-full border-2 border-bg bg-success text-bg">
                      <AppIcon name="check" size={10} />
                    </span>
                  ) : null}
                </span>
                <span
                  className={`w-full truncate text-center text-xs ${on ? "font-semibold" : "text-text-2"}`}
                >
                  {firstName(p.name)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
