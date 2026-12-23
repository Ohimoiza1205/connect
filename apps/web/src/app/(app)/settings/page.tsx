import { zoneChoices } from "@/lib/zones";
import type { Metadata } from "next";
import { Avatar } from "@/components/app/avatar";
import { TipsSwitch } from "@/components/app/tips-switch";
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
      <div className="flex items-center gap-4">
        <Avatar id={user.id} name={user.name} size={64} />
        <div className="min-w-0">
          <p className="text-lg font-semibold">{user.name}</p>
          <p className="truncate text-text-2">{user.email}</p>
        </div>
      </div>
      <ProfileForm
        name={user.name}
        timeZone={user.timeZone ?? "UTC"}
        timeZones={zoneChoices(user.timeZone ?? "UTC")}
      />
      <div className="space-y-1 border-t border-border-subtle pt-6">
        <h3 className="font-semibold">Tips</h3>
        <TipsSwitch on={!prefs?.tipsOff} save={setTips} />
      </div>
    </section>
  );
}
