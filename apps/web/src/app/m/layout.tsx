import Link from "next/link";
import { Logo } from "@/components/brand/logo";

/** Meeting link pages: open to everyone with the link, signed in or not (D-025). */
export default function MeetingLinkLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center px-5">
          <Link href="/" aria-label="Connect home" className="rounded-md">
            <Logo />
          </Link>
        </div>
      </header>
      <main
        id="main"
        className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12"
      >
        {children}
      </main>
    </div>
  );
}
