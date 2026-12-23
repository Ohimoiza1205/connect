import Link from "next/link";
import { Logo } from "@/components/brand/logo";

/** Header and centred column for meeting link pages that are not the call itself. */
export function MeetingShell({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <>
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex h-14 w-full max-w-[62.5rem] items-center px-5">
          <Link href="/" aria-label="Connect home" className="rounded-md">
            <Logo />
          </Link>
        </div>
      </header>
      <main
        id="main"
        className={`mx-auto flex w-full flex-1 flex-col justify-center ${wide ? "" : "max-w-xl px-5 py-12"}`}
      >
        {children}
      </main>
    </>
  );
}
