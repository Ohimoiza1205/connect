import { Logo } from "@/components/brand/logo";

export default function AdminPublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-10 px-5 py-12"
    >
      <div className="flex items-center gap-2">
        <Logo />
        <span className="rounded-sm border border-border px-1.5 py-0.5 text-xs font-medium text-text-2">
          Admin
        </span>
      </div>
      {children}
    </main>
  );
}
