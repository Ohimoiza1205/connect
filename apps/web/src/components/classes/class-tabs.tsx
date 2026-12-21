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
    <nav aria-label="Class" className="flex gap-1 border-b border-border-subtle text-sm">
      {tabs.map(([href, label]) => {
        // Assignment pages belong to Classwork.
        const current =
          path === href || (href === `${base}/classwork` && path.startsWith(`${base}/assignments`));
        return (
          <Link
            key={href}
            href={href!}
            aria-current={current ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-2 px-2.5 py-2 whitespace-nowrap sm:px-3 ${current ? "border-accent font-medium text-text" : "border-transparent text-text-2 hover:text-text"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
