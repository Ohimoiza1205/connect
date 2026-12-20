import Link from "next/link";
import { Logo, LogoMark } from "@/components/brand/logo";

/** Sign-in screens: a calm brand side and a sheet that rises over it on phones (D-016). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside
        aria-hidden="true"
        className="relative overflow-hidden bg-accent-subtle px-6 pt-6 pb-14 lg:p-12"
      >
        <Logo />
        <div className="mt-10 max-w-sm lg:mt-32">
          <p className="text-2xl font-semibold tracking-tight lg:text-3xl">
            Meet, teach and learn together.
          </p>
          <p className="mt-2 text-text-2">
            One place for calls, classes and whiteboards. Free for everyone.
          </p>
        </div>
        <LogoMark className="absolute -right-16 -bottom-20 h-72 w-72 opacity-15 lg:h-[28rem] lg:w-[28rem]" />
      </aside>
      <main
        id="main"
        className="connect-sheet-up relative -mt-6 flex justify-center rounded-t-2xl bg-bg px-5 pt-8 pb-10 shadow-[0_-8px_24px_rgba(20,23,28,0.06)] lg:mt-0 lg:items-center lg:rounded-none lg:shadow-none"
      >
        <div className="w-full max-w-sm">{children}</div>
      </main>
      <p className="sr-only">
        <Link href="/">Connect home</Link>
      </p>
    </div>
  );
}
