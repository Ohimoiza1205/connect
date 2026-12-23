/** Small pen drawings beside page titles, in the same hand as the home page drawing (D-044).
    Black is the page's pen and blue is "you", as everywhere on the website. */
const sketches = {
  /** A letter with a line of handwriting. */
  contact: {
    black: [
      "M24 44C70 40 146 40 196 43C199 72 199 108 196 141C140 145 76 145 25 142C22 110 21 76 24 44",
      "M26 46C56 72 84 92 108 103C134 91 164 70 194 46",
    ],
    blue: [
      "M62 124C70 112 76 113 75 122C75 130 86 112 92 114C97 117 90 127 98 125C108 121 110 114 116 116C121 119 116 127 124 124C132 121 140 118 158 119",
    ],
  },
  /** A steady line. */
  status: {
    black: ["M12 108C40 106 58 109 78 107"],
    blue: [
      "M78 107C84 106 88 92 92 88C97 100 100 120 104 134C112 96 116 60 122 32C128 70 132 112 137 124C141 112 145 105 152 105C172 108 190 105 212 106",
    ],
  },
} as const;

export function Sketch({ of }: { of: keyof typeof sketches }) {
  const s = sketches[of];
  return (
    <svg viewBox="0 0 224 172" aria-hidden="true" className="sketch">
      {[...s.black, ...s.blue].map((d, i) => (
        <path
          key={d}
          d={d}
          pathLength={1}
          className={i >= s.black.length ? "sketch-you" : undefined}
          style={{ animationDelay: `${120 + i * 260}ms` }}
        />
      ))}
    </svg>
  );
}
