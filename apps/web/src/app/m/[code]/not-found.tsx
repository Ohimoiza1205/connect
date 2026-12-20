import Link from "next/link";
import { MeetingShell } from "@/components/call/shell";

export default function MeetingNotFound() {
  return (
    <MeetingShell>
      <h1 className="text-2xl font-semibold tracking-tight">We can&apos;t find that meeting</h1>
      <p className="mt-2 text-text-2">
        Check the link or code with the person who sent it. Codes look like abc-defg-hij.
      </p>
      <Link href="/" className="mt-6 inline-block text-accent underline">
        Go to Connect
      </Link>
    </MeetingShell>
  );
}
