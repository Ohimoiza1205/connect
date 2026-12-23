"use client";

import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

/** The visitor, drawn in the blue pen that means "you" all over the website. */
export function You({ waving }: { waving?: boolean }) {
  const reduced = usePrefersReducedMotion();
  return (
    <svg viewBox="0 0 320 200" aria-hidden="true" className="practice-drawn">
      <path d="M160 34C196 33 216 60 214 92C212 126 190 146 160 146C129 146 108 125 107 91C106 60 126 35 160 34" />
      <path d="M118 66C128 44 146 58 158 48C170 58 190 46 203 64" />
      <path d="M161 94C158 100 158 103 163 104" />
      <path d="M141 82L142 91M179 81L180 90" />
      <path d="M133 108C143 126 177 127 188 107" />
      <path d="M72 200C78 168 108 154 134 151M248 200C243 168 214 155 187 151" />
      {waving ? (
        <path
          className={reduced ? undefined : "practice-hand"}
          d="M262 196C268 170 268 150 263 132C250 116 246 104 252 100C258 97 264 108 269 114C267 98 266 84 273 83C280 83 279 98 281 111C284 99 288 89 294 92C300 95 294 108 292 118C297 112 304 110 306 116C307 124 295 134 290 146C288 160 290 178 291 196"
        />
      ) : null}
    </svg>
  );
}
