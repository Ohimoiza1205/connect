import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** Shown for boards that do not exist and boards you cannot open: the two look the same. */
export default function BoardNotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
      <h1 className="text-2xl font-semibold tracking-tight">Board not found</h1>
      <p className="text-text-2">
        This board does not exist, or you cannot open it. If someone shared it with you, ask them to
        check that link sharing is on.
      </p>
      <Link href="/boards" className={buttonVariants({ variant: "secondary" }) + " self-start"}>
        Go to your boards
      </Link>
    </div>
  );
}
