import Link from "next/link";
import { RingPicture } from "@/components/auth/ring-picture";
import { Logo } from "@/components/brand/logo";
import { Visits } from "@/components/visits/visits";

/** Sign-in screens: the form, and on computers the logo made of people beside it. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-screen flex min-h-dvh flex-col overflow-x-clip text-base lg:grid lg:grid-cols-2">
      <Visits />
      {/* The picture is a sheet of the button's blue; the logo in it is white, with people inside. */}
      <div className="hidden p-3 lg:block">
        <div className="sticky top-3 flex h-[calc(100dvh-1.5rem)] items-center justify-center overflow-hidden rounded-xl bg-[#1d5bd6] pr-[8%]">
          <div className="w-[min(68%,70dvh)]">
            <RingPicture />
          </div>
        </div>
      </div>
      <div className="flex flex-1 flex-col">
        <header className="flex items-start justify-between px-5 pt-5 lg:px-10 lg:pt-9">
          <Link href="/" aria-label="Connect home" className="inline-block rounded-md">
            <Logo />
          </Link>
          <div className="mr-3 w-24 lg:hidden">
            <RingPicture small />
          </div>
        </header>
        <main
          id="main"
          className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-6 pb-10 lg:max-w-[29rem] lg:justify-center lg:pb-28"
        >
          <div>{children}</div>
        </main>
      </div>
    </div>
  );
}
