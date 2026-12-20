import type { Metadata } from "next";
import { ProfileForm } from "@/components/app/profile-form";
import { setTips } from "@/server/actions/meetings";
import { db } from "@/server/db";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Profile settings" };

export default async function ProfileSettingsPage() {
  const { user } = await requireActiveUser();
  const prefs = await db().user.findUnique({ where: { id: user.id }, select: { tipsOff: true } });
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
      <form action={setTips} className="space-y-2 border-t border-border-subtle pt-6">
        <h3 className="font-semibold">Tips</h3>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="tips"
            defaultChecked={!prefs?.tipsOff}
            className="size-4 accent-accent"
          />
          Show short tips about features I have not tried
        </label>
        <button type="submit" className="text-sm font-medium text-accent underline">
          Update tips
        </button>
      </form>
      <p className="text-sm text-muted">
        Profile pictures arrive with file storage in a later stage.
      </p>
    </section>
  );
}
