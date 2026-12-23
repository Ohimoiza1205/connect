import Image from "next/image";

/**
 * The logo with people in it: a family inside the ring, and the person they are calling as the
 * dot. Each step of signing in brings the dot closer; when the code is right it takes its place
 * in the gap (globals.css, .ring-dot). Computers only, so phones do not download the photos.
 * Decorative. Photo credits: docs/MEDIA_CREDITS.md.
 */
export function RingPicture() {
  return (
    <div aria-hidden="true" className="relative aspect-square w-full max-w-[34rem]">
      <div className="absolute inset-[13%] overflow-hidden rounded-full">
        <Image
          src="/media/people/ring-family.webp"
          alt=""
          fill
          sizes="(min-width: 1024px) 420px, 1px"
          className="object-cover"
        />
      </div>
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full text-accent">
        <path
          d="M49.7 14.300 A25 25 0 1 0 49.7 49.700"
          fill="none"
          stroke="currentColor"
          strokeWidth="4.500"
          strokeLinecap="round"
        />
      </svg>
      <div className="ring-dot absolute top-1/2 left-[89%] size-[23%] overflow-hidden rounded-full border-[6px] border-accent">
        <Image
          src="/media/people/ring-caller.webp"
          alt=""
          fill
          sizes="(min-width: 1024px) 140px, 1px"
          className="object-cover"
        />
      </div>
    </div>
  );
}
