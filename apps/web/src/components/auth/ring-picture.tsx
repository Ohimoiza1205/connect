import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * The logo with people in it: a family inside the ring, and the person they are calling as the
 * dot. Each step of signing in brings the dot closer; when the code is right it takes its place
 * in the gap (globals.css, .ring-dot). `small` is the same in the corner of a phone.
 * Decorative. Photo credits: docs/MEDIA_CREDITS.md.
 */
export function RingPicture({ small = false }: { small?: boolean }) {
  // A size of one pixel where it is hidden, so nothing large is fetched for nothing.
  const sizes = (large: string, corner: string) =>
    small ? `(min-width: 1024px) 1px, ${corner}` : `(min-width: 1024px) ${large}, 1px`;
  return (
    <div aria-hidden="true" className="relative aspect-square w-full max-w-[40rem]">
      <div className="absolute inset-[13%] overflow-hidden rounded-full">
        <Image
          src="/media/people/ring-family.webp"
          alt=""
          fill
          sizes={sizes("420px", "80px")}
          className="object-cover"
        />
      </div>
      <svg
        viewBox="0 0 64 64"
        className={cn("absolute inset-0 size-full", small ? "text-accent" : "text-white")}
      >
        <path
          d="M49.7 14.300 A25 25 0 1 0 49.7 49.700"
          fill="none"
          stroke="currentColor"
          strokeWidth={small ? 4.5 : 5}
          strokeLinecap="round"
        />
      </svg>
      <div
        className={cn(
          "ring-dot absolute top-1/2 left-[89%] size-[23%] overflow-hidden rounded-full",
          small ? "border-2 border-accent" : "border-[7px] border-white",
        )}
      >
        <Image
          src="/media/people/ring-caller.webp"
          alt=""
          fill
          sizes={sizes("140px", "28px")}
          className="object-cover"
        />
      </div>
    </div>
  );
}
