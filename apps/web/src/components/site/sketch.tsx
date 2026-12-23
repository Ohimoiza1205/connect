/** Small pen drawings beside page titles, in the same hand as the home page drawing (D-044).
    Black is the page's pen and blue is "you", as everywhere on the website. */
const sketches = {
  /** Two speech bubbles: a question and its answer. */
  help: {
    black: [
      "M22 30C48 18 104 17 126 28C139 36 139 82 126 92C112 100 78 101 62 99C54 108 44 116 32 120C37 112 39 104 38 97C20 94 13 84 12 62C11 46 13 35 22 30",
      "M62 47C64 35 86 34 87 48C88 58 75 59 75 70",
      "M75 82l0.6 1.2",
    ],
    blue: [
      "M140 74C166 70 200 74 208 86C214 98 213 126 204 134C201 137 199 138 196 139C196 147 199 154 204 160C194 157 184 151 178 143C158 145 128 145 116 137C108 130 108 118 109 110",
      "M140 112L154 125L183 96",
    ],
  },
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
  /** A key, and the door it fits. */
  security: {
    black: [
      "M118 158C117 112 117 66 119 22C146 19 176 19 203 22C206 66 206 112 204 158",
      "M104 159C138 156 184 157 216 158",
      "M184 88C188 83 194 88 190 93C187 97 181 93 184 88",
    ],
    blue: [
      "M30 92C30 74 58 72 59 91C60 110 31 111 30 92",
      "M59 91C76 89 88 90 104 91M88 91L88 103M99 91L99 101",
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
