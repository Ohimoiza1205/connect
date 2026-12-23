import { cn } from "@/lib/cn";
import { SignOutForm } from "./sign-out-form";

export function SignOutButton({ className }: { className?: string }) {
  return (
    <SignOutForm>
      <button
        type="submit"
        className={cn("text-sm text-text-2 underline hover:text-text", className)}
      >
        Sign out
      </button>
    </SignOutForm>
  );
}
