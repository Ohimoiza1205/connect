import { Logo, LogoLoader } from "@/components/brand/logo";

/**
 * Temporary holding page until the public website is built in Phase 04.
 * It states plainly that Connect is not available yet (no mock features).
 */
export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <Logo />
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">Connect is being built</h1>
        <p className="text-text-2">
          One place to meet, teach, learn and collaborate. Calls, classes and whiteboards, free for
          everyone.
        </p>
        <p className="text-muted">There is nothing to sign up for yet.</p>
      </div>
      <LogoLoader label="Work in progress" className="items-start" />
    </main>
  );
}
