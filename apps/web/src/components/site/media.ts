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
  hello: {
    src: "/media/photos/8791207.webp",
    small: "/media/photos/8791207-small.webp",
    alt: "A woman with grey hair and glasses waving at her laptop",
  },
  board: {
    src: "/media/photos/5905751.webp",
    alt: "A smiling teacher at a laptop, with sums on the whiteboard behind her",
  },
  homework: {
    src: "/media/photos/8055130.webp",
    alt: "A father helping his daughter with her homework at the table",
  },
} as const;
