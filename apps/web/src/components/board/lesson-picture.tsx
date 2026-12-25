import { cn } from "@/lib/cn";

/** The first slide of a ready-made lesson, made by scripts/lesson-pictures.mjs. */
export function LessonPicture({ id, className }: { id: string; className?: string }) {
  return (
    <span
      className={cn(
        "block aspect-video overflow-hidden rounded-lg border border-border bg-white",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small already, from our own site */}
      <img
        src={`/media/lessons/${id}.webp`}
        alt=""
        width={640}
        height={360}
        loading="lazy"
        className="size-full object-cover"
      />
    </span>
  );
}
