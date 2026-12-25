"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export function ClassTabs({
  classId,
  teacher,
  lessons,
}: {
  classId: string;
  teacher: boolean;
  /** Lessons were kept, so there is something to go through again. */
  lessons: boolean;
}) {
  const path = usePathname();
  const bar = useRef<HTMLElement>(null);
  // With large text the tabs do not all fit: the one that is open is always in view.
  useEffect(() => {
    const on = bar.current?.querySelector<HTMLElement>("[aria-current]");
    if (bar.current && on)
      bar.current.scrollLeft = on.offsetLeft - (bar.current.clientWidth - on.offsetWidth) / 2;
  }, [path]);
  const base = `/classes/${classId}`;
  const tabs = [
    [base, "Stream"],
    [`${base}/classwork`, "Classwork"],
    ...(lessons ? [[`${base}/lessons`, "Lessons"]] : []),
    [`${base}/grades`, "Grades"],
    [`${base}/people`, "People"],
    ...(teacher ? [[`${base}/settings`, "Settings"]] : []),
  ];
  return (
    <nav
      ref={bar}
      aria-label="Class"
      className="relative flex overflow-x-auto sm:gap-1 border-b border-border-subtle max-lg:-mr-5 max-lg:-ml-5 max-lg:px-5"
    >
      {tabs.map(([href, label]) => {
        // Assignment pages belong to Classwork.
        const current =
          path === href ||
          (href === `${base}/classwork` && path.startsWith(`${base}/assignments`)) ||
          (href === `${base}/people` && path === `${base}/attendance`);
        return (
          <Link
            key={href}
            href={href!}
            aria-current={current ? "page" : undefined}
            className={`flex h-12 shrink-0 items-center border-b-[3px] px-[min(0.75rem,1.9vw)] text-[min(1rem,4vw)] font-medium whitespace-nowrap tight:text-base sm:px-3 first:pl-0 ${current ? "border-accent text-text" : "border-transparent text-text-2 hover:text-text"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
