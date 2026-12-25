import Link from "next/link";
import {
  AccountMenu,
  Bell,
  FeedbackButton,
  MenuSubmit,
  Sidebar,
  TabBar,
} from "@/components/app/nav";
import { OfflineLinks } from "@/components/app/offline-links";
import { KeepPlace } from "@/components/app/keep-place";
import { KeepAlerts } from "@/components/app/call-alerts";
import { DeletionNotice } from "@/components/app/deletion-notice";
import { ShowPhotos } from "@/components/app/person-photo";
import { SoonProvider, SoonSide, SoonTop } from "@/components/app/soon";
import { Search } from "@/components/app/search";
import { PulseProvider } from "@/components/app/pulse";
import { SignOutForm } from "@/components/auth/sign-out-form";
import { Logo, LogoMark } from "@/components/brand/logo";
import { IncomingCall } from "@/components/call/incoming-call";
import { pushEnv } from "@/lib/env";
import { pulseFor } from "@/server/home/pulse";
import { requireActiveUser } from "@/server/session";

function SignOut() {
  return (
    <SignOutForm>
      <MenuSubmit label="Sign out" icon="signOut" />
    </SignOutForm>
  );
}

/** Signed-in area. Every page here is guarded on the server (SEC-10). */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireActiveUser();
  const alerts = Boolean(pushEnv()) && !user.isMinor;
  const pulse = await pulseFor(user.id);
  return (
    <PulseProvider initial={pulse}>
      <ShowPhotos />
      <SoonProvider timeZone={user.timeZone ?? "UTC"}>
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <div className="flex flex-1 text-base lg:bg-canvas">
          <aside className="sticky top-0 hidden h-dvh w-62 shrink-0 flex-col px-3 pt-5 pb-3 lg:flex">
            <Link
              href="/home"
              aria-label="Connect home"
              className="mb-7 self-start rounded-md px-3"
            >
              <Logo />
            </Link>
            <Sidebar />
            <SoonSide />
            <FeedbackButton />
            <AccountMenu user={{ id: user.id, name: user.name }} signOut={<SignOut />} />
          </aside>
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="app-bar sticky top-0 z-20 flex h-14 items-center justify-between gap-3 bg-bg px-5 lg:h-16 lg:bg-canvas lg:pr-5 lg:pl-0">
              <Link
                href="/home"
                aria-label="Connect home"
                className="-ml-2 grid size-11 place-items-center rounded-md lg:hidden"
              >
                <LogoMark />
              </Link>
              <SoonTop />
              <div className="flex items-center gap-1 lg:flex-1 lg:justify-between">
                <Search timeZone={user.timeZone ?? "UTC"} />
                <Bell />
              </div>
            </header>
            {/* The page is a sheet that slides under the bar; its corner stays (globals.css). */}
            <div className="flex flex-1 flex-col bg-bg">
              <main
                id="main"
                className="mx-auto w-full max-w-[74rem] flex-1 px-5 pt-3 pb-28 lg:px-12 lg:pt-10 lg:pb-20"
              >
                <DeletionNotice user={user} />
                {children}
              </main>
            </div>
          </div>
        </div>
        <TabBar signOut={<SignOut />} />
        <IncomingCall />
        <KeepPlace />
        <OfflineLinks />
        {alerts ? <KeepAlerts userId={user.id} /> : null}
      </SoonProvider>
    </PulseProvider>
  );
}
