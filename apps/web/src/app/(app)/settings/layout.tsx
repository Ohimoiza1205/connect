import { SettingsNav, SettingsTop } from "@/components/app/settings-nav";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <SettingsTop />
      <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <SettingsNav />
        <div className="max-w-2xl min-w-0">{children}</div>
      </div>
    </div>
  );
}
