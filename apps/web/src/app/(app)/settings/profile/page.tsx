import type { Metadata } from "next";
import { ProfileSection } from "@/components/app/profile-section";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfileSettingsPage() {
  const { user } = await requireActiveUser();
  return <ProfileSection user={user} />;
}
