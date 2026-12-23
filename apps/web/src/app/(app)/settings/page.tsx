import { zoneChoices } from "@/lib/zones";
import type { Metadata } from "next";
import { Avatar } from "@/components/app/avatar";
import { ProfileForm } from "@/components/app/profile-form";
import { Button } from "@/components/ui/button";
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
      <form action={setTips} className="space-y-2 border-t border-border-subtle pt-6">
        <h3 className="font-semibold">Tips</h3>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            name="tips"
            defaultChecked={!prefs?.tipsOff}
            className="size-5 accent-accent"
          />
          Show short tips about features I have not tried
        </label>
        <Button type="submit" variant="secondary">
          Save tips choice
        </Button>
      </form>
    </section>
  );
}
