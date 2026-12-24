import { ShowPhotos } from "@/components/app/person-photo";
import { getActiveSession } from "@/server/session";

/** Meeting link pages: open to everyone with the link, signed in or not (D-025). */
export default async function MeetingLinkLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      {(await getActiveSession()) ? <ShowPhotos /> : null}
      {children}
    </div>
  );
}
