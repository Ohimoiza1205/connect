import Link from "next/link";
import { RingPicture } from "@/components/auth/ring-picture";
import { Logo } from "@/components/brand/logo";

/** Sign-in screens: the form, and on computers the logo made of people beside it. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-screen flex min-h-dvh flex-col overflow-x-clip text-base">
      <header className="flex items-start justify-between px-5 pt-5 lg:px-10 lg:pt-8">
        <Link href="/" aria-label="Connect home" className="inline-block rounded-md">
          <Logo />
        </Link>
        <div className="mr-3 w-24 lg:hidden">
          <RingPicture small />
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-6xl flex-1 items-start gap-x-24 px-5 pt-6 pb-10 lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-center lg:px-10 lg:pt-0 lg:pb-24">
        <div className="hidden pr-16 lg:block">
          <RingPicture />
        </div>
        <main id="main" className="mx-auto w-full max-w-md">
          {children}
        </main>
      </div>
    </div>
  );
}
