"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { AdminIcon, type AdminIconName } from "./icons";

export type NavItem = { href: string; label: string; icon: AdminIconName; count?: number };
export type NavGroup = { items: NavItem[] };

/** The item for a page: the longest menu path that the address starts with. */
function current(pathname: string, groups: NavGroup[]): string | null {
  const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
  return (
    hrefs
      .filter((h) => pathname === h || (h !== "/admin" && pathname.startsWith(`${h}/`)))
      .sort((a, b) => b.length - a.length)[0] ?? null
  );
}

function Count({ n, what }: { n?: number; what: string }) {
  if (!n) return null;
  return (
    <span className="inline-block min-w-5 rounded-full bg-danger px-1.5 text-center text-xs leading-5 whitespace-nowrap font-semibold text-white tabular-nums dark:text-black">
      {n}
      <span className="sr-only"> {what} waiting</span>
    </span>
  );
}

function Items({
  group,
  active,
  onPick,
}: {
  group: NavGroup;
  active: string | null;
  onPick?: () => void;
}) {
  return (
    <ul>
      {group.items.map((i) => (
        <li key={i.href}>
          <Link
            href={i.href}
            onClick={onPick}
            aria-current={i.href === active ? "page" : undefined}
            className={cn(
              "flex min-h-10 items-center gap-3 rounded-md px-3 text-[0.9375rem] font-medium max-lg:min-h-11 max-lg:text-base",
              i.href === active
                ? "bg-accent-subtle text-accent-hover"
                : "text-text-2 hover:bg-border-subtle/60 hover:text-text",
            )}
          >
            <AdminIcon name={i.icon} />
            <span className="flex-1">{i.label}</span>
            <Count n={i.count} what={i.label.toLowerCase()} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The menu beside the page on a computer. */
export function SideNav({ groups }: { groups: NavGroup[] }) {
  const active = current(usePathname(), groups);
  return (
    <nav aria-label="Admin" className="min-h-0 flex-1 overflow-y-auto">
      <div className="space-y-2">
        {groups.map((g) => (
          <div
            key={g.items[0]!.href}
            className="border-border-subtle not-first:border-t not-first:pt-2"
          >
            <Items group={g} active={active} />
          </div>
        ))}
      </div>
    </nav>
  );
}

/** On a phone: the pages needed in a hurry under the thumb, and everything else behind Menu. */
export function PhoneNav({
  groups,
  quick,
  signOut,
}: {
  groups: NavGroup[];
  quick: string[];
  signOut: () => Promise<void>;
}) {
  const pathname = usePathname();
  const active = current(pathname, groups);
  const dialog = useRef<HTMLDialogElement>(null);
  const all = groups.flatMap((g) => g.items);
  const items = quick.flatMap((href) => all.find((i) => i.href === href) ?? []);
  const inMenu = active !== null && !quick.includes(active);

  return (
    <>
      <nav
        aria-label="Admin"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border-subtle bg-bg pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="flex">
          {items.map((i) => (
            <li key={i.href} className="flex-1">
              <Link
                href={i.href}
                aria-current={i.href === active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center text-xs font-medium",
                  i.href === active ? "text-accent-hover" : "text-text-2",
                )}
              >
                <span className="relative mb-0.5">
                  <AdminIcon name={i.icon} size={22} />
                  <span className="absolute -top-1.5 left-3.5">
                    <Count n={i.count} what={i.label.toLowerCase()} />
                  </span>
                </span>
                {i.label}
              </Link>
            </li>
          ))}
          <li className="flex-1">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => dialog.current?.showModal()}
              className={cn(
                "flex h-16 w-full flex-col items-center justify-center text-xs font-medium",
                inMenu ? "text-accent-hover" : "text-text-2",
              )}
            >
              <AdminIcon name="menu" size={22} className="mb-0.5" />
              Menu
            </button>
          </li>
        </ul>
      </nav>
      <dialog
        ref={dialog}
        aria-label="Admin menu"
        className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-lg border-t border-border bg-bg p-4 text-text backdrop:bg-black/40 lg:hidden"
      >
        <div className="mb-2 flex items-center justify-between">
          <p className="px-3 font-semibold">Menu</p>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="h-11 rounded-md px-3 text-text-2"
          >
            Close
          </button>
        </div>
        <div className="space-y-3 pb-2">
          {groups.map((g) => (
            <div key={g.items[0]!.href}>
              <Items group={g} active={active} onPick={() => dialog.current?.close()} />
            </div>
          ))}
          <form action={signOut} className="border-t border-border-subtle pt-3">
            <button type="submit" className="h-11 w-full rounded-md px-3 text-left text-text-2">
              Sign out
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}

/** Find someone from any page. "/" puts the cursor here, as people expect from other tools. */
export function FindPerson() {
  const input = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const found = useSearchParams().get("q") ?? "";
  const q = pathname === "/admin/users" ? found : "";
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t?.closest("input, textarea, select, [contenteditable], dialog")) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <form action="/admin/users" role="search" className="relative min-w-0 flex-1 lg:max-w-md">
      <AdminIcon
        name="search"
        size={18}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
      />
      <label htmlFor="find-person" className="sr-only">
        Find a person by name, email or ID
      </label>
      <input
        key={q}
        ref={input}
        defaultValue={q}
        id="find-person"
        name="q"
        type="search"
        autoComplete="off"
        placeholder="Find a person"
        className="h-10 w-full rounded-md border border-border-strong bg-raised pr-3 pl-9 text-base outline-none placeholder:text-muted focus:border-accent focus:ring-3 focus:ring-accent/20 lg:text-sm"
      />
    </form>
  );
}
