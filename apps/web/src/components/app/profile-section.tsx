import { Avatar } from "@/components/app/avatar";
import { PhotoEditor } from "@/components/app/photo-editor";
import { ProfileForm } from "@/components/app/profile-form";
import { SaveSwitch } from "@/components/app/save-switch";
import { zoneChoices } from "@/lib/zones";
import { setTips } from "@/server/actions/meetings";
import { db } from "@/server/db";

/** Name, time zone and tips. */
export async function ProfileSection({
  user,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    timeZone?: string | null;
    isMinor?: boolean | null;
  };
}) {
  const prefs = await db().user.findUnique({
    where: { id: user.id },
    select: { tipsOff: true, photoOff: true, photo: { select: { id: true } } },
  });
  return (
    <section aria-labelledby="profile-h" className="space-y-6">
      <h2 id="profile-h" className="text-xl font-semibold tracking-tight">
        Profile
      </h2>
      <div className="flex items-center gap-4">
        <Avatar id={user.id} name={user.name} size={64} />
        <div className="min-w-0">
          <p className="text-lg font-semibold">{user.name}</p>
          <p className="truncate text-text-2">{user.email}</p>
          {user.isMinor ? null : prefs?.photoOff ? (
            <p className="mt-1 text-sm text-text-2">Photos are turned off for your account.</p>
          ) : (
            <PhotoEditor me={user.id} has={Boolean(prefs?.photo)} />
          )}
        </div>
      </div>
      <ProfileForm
        name={user.name}
        timeZone={user.timeZone ?? "UTC"}
        timeZones={zoneChoices(user.timeZone ?? "UTC")}
      />
      <div className="border-t border-border-subtle pt-4">
        <SaveSwitch
          label="Show short tips about features I have not tried"
          on={!prefs?.tipsOff}
          save={setTips}
        />
      </div>
    </section>
  );
}
