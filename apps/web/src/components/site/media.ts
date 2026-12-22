/**
 * Real people on the public website (D-042). Every clip and photo comes from Pexels under the
 * Pexels License (free to use and change, no attribution required; people may not be shown in a
 * bad light or as endorsing anything). Credits and source links are kept in docs/MEDIA_CREDITS.md.
 * Clips are trimmed to 7 seconds, 640 x 360, no sound, and served from our own site.
 */
export type Clip = {
  id: number;
  /** Name shown on the sample call tile. A first name only; it is not the person's real name. */
  name: string;
  /** Short description for anyone who cannot see the picture. */
  alt: string;
};

export const clips = {
  host: { id: 8685438, name: "Daniel", alt: "A man in a beige jacket smiling at his laptop" },
  lena: { id: 8135789, name: "Mei", alt: "A woman in a blazer talking at her desk" },
  teacher: { id: 7013395, name: "Mrs Hale", alt: "A teacher with glasses at a laptop" },
  sam: { id: 8136089, name: "Sam", alt: "A young man waving at his laptop" },
  ana: { id: 4962731, name: "Ana", alt: "A woman talking to the camera" },
  family: {
    id: 8439256,
    name: "Grandma and Grandpa",
    alt: "An older couple laughing over a tablet",
  },
  leo: { id: 7686335, name: "Leo", alt: "A man with a headset at his laptop" },
} satisfies Record<string, Clip>;

export const clipSrc = (c: Clip) => `/media/people/${c.id}.mp4`;
export const clipPoster = (c: Clip) => `/media/people/${c.id}.jpg`;

export const photos = {
  learning: {
    src: "/media/photos/7014805.webp",
    alt: "A child at a desk watching a teacher on a laptop",
  },
  family: {
    src: "/media/photos/8440984.webp",
    alt: "An older couple on a video call with a younger man",
  },
  work: {
    src: "/media/photos/6985526.webp",
    alt: "A man in a meeting with colleagues on his laptop",
  },
} as const;
