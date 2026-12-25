import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** Shown for lessons that do not exist and lessons you cannot open: the two look the same. */
export default function LessonNotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
      <h1 className="text-2xl font-semibold tracking-tight">Lesson not found</h1>
      <p className="text-text-2">It was deleted, or it is not shared with you.</p>
      <Link href="/home" className={buttonVariants({ variant: "secondary" }) + " self-start"}>
        Go to Home
      </Link>
    </div>
  );
}
