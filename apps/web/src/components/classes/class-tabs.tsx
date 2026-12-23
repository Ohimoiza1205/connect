"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function ClassTabs({ classId, teacher }: { classId: string; teacher: boolean }) {
  const path = usePathname();
  const base = `/classes/${classId}`;
  const tabs = [
    [base, "Stream"],
    [`${base}/classwork`, "Classwork"],
    [`${base}/grades`, "Grades"],
    [`${base}/people`, "People"],
    ...(teacher ? [[`${base}/settings`, "Settings"]] : []),
  ];
  return (
    <nav
      aria-label="Class"
      className="flex gap-1 overflow-x-auto border-b border-border-subtle max-lg:-mx-5 max-lg:px-5"
    >
      {tabs.map(([href, label]) => {
        // Assignment pages belong to Classwork.
        const current =
          path === href || (href === `${base}/classwork` && path.startsWith(`${base}/assignments`));
        return (
          <Link
            key={href}
            href={href!}
            aria-current={current ? "page" : undefined}
            className={`flex h-12 shrink-0 items-center border-b-[3px] px-3 font-medium whitespace-nowrap ${current ? "border-accent text-text" : "border-transparent text-text-2 hover:text-text"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
