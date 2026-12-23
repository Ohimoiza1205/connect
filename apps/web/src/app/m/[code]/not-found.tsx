import Link from "next/link";
import { UnknownCode } from "@/components/meetings/unknown-code";
import { MeetingShell } from "@/components/call/shell";

export default function MeetingNotFound() {
  return (
    <MeetingShell>
      <h1 className="text-2xl font-semibold tracking-tight">We can&apos;t find that meeting</h1>
      <UnknownCode />
      <Link href="/" className="mt-6 inline-block text-accent underline">
        Go to Connect
      </Link>
    </MeetingShell>
  );
}
