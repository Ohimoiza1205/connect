import type { Metadata } from "next";
import { ProfileForm } from "@/components/app/profile-form";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Profile settings" };

export default async function ProfileSettingsPage() {
  const { user } = await requireActiveUser();
  return (
    <section aria-labelledby="profile-h" className="space-y-6">
      <h2 id="profile-h" className="text-xl font-semibold">
        Profile
      </h2>
      <dl className="text-sm">
        <dt className="text-muted">Email</dt>
        <dd>{user.email}</dd>
      </dl>
      <ProfileForm
        name={user.name}
        timeZone={user.timeZone ?? "UTC"}
        language={user.language ?? "en"}
        timeZones={Intl.supportedValuesOf("timeZone")}
      />
      <p className="text-sm text-muted">
        Profile pictures arrive with file storage in a later stage.
      </p>
    </section>
  );
}
