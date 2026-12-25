"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Avatar } from "./avatar";
import { AppIcon, type AppIconName } from "./icons";
import { askFeedback } from "@/lib/feedback";
import { usePulse } from "./pulse";

type Place = { href: string; label: string; icon: AppIconName };

const HOME: Place = { href: "/home", label: "Home", icon: "home" };
const MESSAGES: Place = { href: "/messages", label: "Messages", icon: "messages" };
const MEETINGS: Place = { href: "/meetings", label: "Meetings", icon: "meetings" };
const CLASSES: Place = { href: "/classes", label: "Classes", icon: "classes" };
const BOARDS: Place = { href: "/boards", label: "Whiteboards", icon: "boards" };
const CALENDAR: Place = { href: "/calendar", label: "Calendar", icon: "calendar" };

const SIDEBAR = [HOME, MEETINGS, MESSAGES, CALENDAR, BOARDS, CLASSES];
const TABS = [HOME, MEETINGS, BOARDS, MESSAGES];
const MORE = [CALENDAR, CLASSES];

/**
 * Where the person is, or already on the way to: a press marks its place at once, and does not
 * wait for the page.
 */
function useActive() {
  const path = usePathname();
  const [going, setGoing] = useState<{ from: string; to: string } | null>(null);
  // Arrived somewhere: coming back here later is not being on the way again.
  if (going && going.from !== path) setGoing(null);
  const at = going?.from === path ? going.to : path;
  return {
    active: (href: string) => at === href || at.startsWith(`${href}/`),
    press: (to: string) => () => setGoing({ from: path, to }),
  };
}

const countText = (n: number) => (n > 99 ? "99+" : String(n));

/** The left side on computers and tablets held sideways. */
export function Sidebar() {
  const { active, press } = useActive();
  const { messages } = usePulse();
  return (
    <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto">
      <ul className="space-y-1">
        {SIDEBAR.map((p) => {
          const on = active(p.href);
          return (
            <li key={p.href}>
              <Link
                href={p.href}
                onNavigate={press(p.href)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-full px-4 transition-colors duration-100",
                  on
                    ? "bg-bg font-semibold text-text"
                    : "font-medium text-text-2 hover:bg-bg/60 hover:text-text",
                )}
              >
                <AppIcon name={p.icon} className={on ? "text-accent" : undefined} />
                <span className="flex-1">{p.label}</span>
                {p === MESSAGES && messages > 0 ? <Count n={messages} what="new" /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Count({ n, what }: { n: number; what: string }) {
  return (
    <span className="min-w-5.5 rounded-full bg-accent px-1.5 text-center text-xs leading-5.5 font-semibold text-on-accent tabular-nums">
      {countText(n)}
      <span className="sr-only"> {what}</span>
    </span>
  );
}

/** The place you are in has its icon on a blue pill. */
function TabIcon({ name, on }: { name: AppIconName; on: boolean }) {
  return (
    <span
      className={cn(
        "grid h-7.5 w-14 max-w-full place-items-center rounded-full",
        on && "bg-accent-subtle text-accent",
      )}
    >
      <AppIcon name={name} size={23} />
    </span>
  );
}

/** The bar at the bottom of a phone screen. */
export function TabBar({ signOut }: { signOut: ReactNode }) {
  const { active, press } = useActive();
  const { messages } = usePulse();
  const moreOn = [...MORE, { href: "/settings" }].some((p) => active(p.href));
  const item =
    "relative flex h-16 w-full flex-col items-center justify-center gap-0.5 text-[min(0.75rem,3.4vw)] font-medium";
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-bg pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {TABS.map((p) => {
          const on = active(p.href);
          return (
            <li key={p.href}>
              <Link
                href={p.href}
                onNavigate={press(p.href)}
                aria-current={on ? "page" : undefined}
                className={cn(item, on ? "text-text" : "text-text-2")}
              >
                <TabIcon name={p.icon} on={on} />
                {p.label}
                {p === MESSAGES && messages > 0 ? (
                  <span className="absolute top-1.5 left-1/2 ml-2 min-w-4.5 rounded-full bg-accent px-1 text-center text-[0.6875rem] leading-4.5 font-semibold text-on-accent">
                    {countText(messages)}
                    <span className="sr-only"> new</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
        <li>
          <Menu
            label="More"
            side="top"
            className={cn(item, moreOn ? "text-text" : "text-text-2")}
            button={
              <>
                <TabIcon name="more" on={moreOn} />
                More
              </>
            }
          >
            {MORE.map((p) => (
              <MenuLink key={p.href} {...p} />
            ))}
            <MenuLink href="/settings" label="Settings" icon="settings" />
            <MenuLink href="/help" label="Help" icon="help" />
            <MenuFeedback />
            {signOut}
          </Menu>
        </li>
      </ul>
    </nav>
  );
}

export function Bell() {
  const { notifications } = usePulse();
  return (
    <Link
      href="/notifications"
      className="relative inline-flex h-11 items-center gap-2 rounded-full px-3 text-text-2 hover:bg-surface hover:text-text lg:hover:bg-bg/60"
    >
      <AppIcon name="bell" size={22} />
      <span className="sr-only sm:not-sr-only sm:text-sm sm:font-medium">Notifications</span>
      {notifications > 0 ? (
        <span
          data-testid="unread-count"
          className="min-w-5 rounded-full bg-accent px-1.5 text-center text-xs leading-5 font-semibold text-on-accent max-sm:absolute max-sm:top-0.5 max-sm:right-0"
        >
          {countText(notifications)}
          <span className="sr-only"> unread</span>
        </span>
      ) : null}
    </Link>
  );
}

/** The person's own row at the foot of the sidebar: settings and sign out. */
export function AccountMenu({
  user,
  signOut,
}: {
  user: { id: string; name: string };
  signOut: ReactNode;
}) {
  return (
    <Menu
      label={`Account: ${user.name}`}
      side="top"
      className="flex h-13 w-full items-center gap-3 rounded-full px-2.5 text-left hover:bg-bg/60"
      button={
        <>
          <Avatar id={user.id} name={user.name} size={32} />
          <span className="sr-only">Account:</span>
          <span className="min-w-0 flex-1 truncate font-medium">{user.name}</span>
          <AppIcon name="more3" className="text-muted" />
        </>
      }
    >
      <MenuLink href="/settings" label="Settings" icon="settings" />
      <MenuLink href="/help" label="Help" icon="help" />
      {signOut}
    </Menu>
  );
}

export const menuItem =
  "flex h-11 w-full items-center gap-3 rounded-md px-3 text-left text-base font-medium text-text hover:bg-surface focus-visible:bg-surface";

export function MenuLink({ href, label, icon }: Place) {
  return (
    <Link href={href} className={menuItem}>
      <AppIcon name={icon} className="text-text-2" />
      {label}
    </Link>
  );
}

function MenuFeedback() {
  return (
    <button type="button" data-menu-button onClick={askFeedback} className={menuItem}>
      <AppIcon name="feedback" className="text-text-2" />
      Send feedback
    </button>
  );
}

/** Always in sight on a computer, so that nobody has to look for it. */
export function FeedbackButton() {
  return (
    <button
      type="button"
      onClick={askFeedback}
      className="mb-1 flex h-11 w-full items-center gap-3 rounded-full px-4 font-medium text-text-2 hover:bg-bg/60 hover:text-text"
    >
      <AppIcon name="feedback" />
      Send feedback
    </button>
  );
}

/** A choice that does something on the page itself. */
export function MenuButton(props: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      data-menu-button
      disabled={props.disabled}
      onClick={props.onClick}
      className={cn(menuItem, "whitespace-nowrap disabled:opacity-45")}
    >
      {props.children}
    </button>
  );
}

export function MenuSubmit({ label, icon }: { label: string; icon: AppIconName }) {
  return (
    <button type="submit" className={menuItem}>
      <AppIcon name={icon} className="text-text-2" />
      {label}
    </button>
  );
}

/**
 * A button that opens a short list of links. Escape, a click elsewhere or following a link
 * closes it; Escape gives focus back to the button. Plain links inside, so Tab works as usual.
 */
export function Menu({
  label,
  button,
  side,
  align = "stretch",
  className,
  children,
}: {
  label: string;
  button: ReactNode;
  side: "top" | "bottom";
  align?: "stretch" | "end";
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const path = usePathname();
  const [at, setAt] = useState(path);
  if (at !== path) {
    setAt(path);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      // A question that is open in front of the list is answered first.
      if (e.key !== "Escape" || root.current?.querySelector("dialog[open]")) return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="relative"
      // Tabbing out of the list closes it, so it never covers what comes next.
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={className}
      >
        {button}
      </button>
      {open ? (
        <div
          id={id}
          // Choosing something closes the list.
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("button[data-menu-button]")) setOpen(false);
          }}
          className={cn(
            "menu-in absolute z-40 min-w-52 rounded-lg border border-border bg-raised p-1.5 shadow-[0_8px_28px_rgba(20,23,28,0.14)]",
            side === "top" ? "bottom-full mb-2" : "top-full mt-1",
            align === "end" || label === "More" ? "right-0" : "inset-x-0",
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
