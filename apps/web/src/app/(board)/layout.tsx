import { OfflineLinks } from "@/components/app/offline-links";
import { ShowPhotos } from "@/components/app/person-photo";
import { PulseProvider } from "@/components/app/pulse";
import { IncomingCall } from "@/components/call/incoming-call";
import { pulseFor } from "@/server/home/pulse";
import { requireActiveUser } from "@/server/session";

/** Full-screen board pages: no site header, the board fills the window. Calls ring here too. */
export default async function BoardLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireActiveUser();
  return (
    <PulseProvider initial={await pulseFor(user.id)}>
      <ShowPhotos />
      <main id="main">{children}</main>
      <IncomingCall />
      <OfflineLinks />
    </PulseProvider>
  );
}
