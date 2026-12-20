import { signOut } from "@/server/actions/sign-out";
import { cn } from "@/lib/cn";

export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className={cn("text-sm text-text-2 underline hover:text-text", className)}
      >
        Sign out
      </button>
    </form>
  );
}
