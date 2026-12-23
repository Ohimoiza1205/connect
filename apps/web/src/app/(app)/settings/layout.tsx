import { SettingsNav } from "@/components/app/settings-nav";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <h1 className="mb-6 text-[1.75rem] leading-tight font-semibold tracking-tight">Settings</h1>
      <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <SettingsNav />
        <div className="max-w-xl min-w-0">{children}</div>
      </div>
    </div>
  );
}
