"use client";
import { useEffect, useState } from "react";

/** On the way in. Mostly for a blink; longer on a weak connection. */
export function Connecting({ title, onLeave }: { title: string; onLeave: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(t);
  }, []);
  return (
    <main
      id="main"
      className="flex h-dvh flex-col items-center justify-center gap-6 bg-[#0f1319] px-5 text-center text-[#eef1f6]"
    >
      <div>
        <h1 className="text-[1.75rem] leading-tight font-semibold wrap-anywhere">{title}</h1>
        <p role="status" className="mt-2 text-lg text-[#b6bfcd]">
          {slow ? "Still connecting. Your connection is slow." : "Connecting"}
        </p>
      </div>
      <button
        type="button"
        onClick={onLeave}
        className="min-h-11 rounded-full border border-[#667082] px-6 font-medium hover:bg-white/10"
      >
        Leave
      </button>
    </main>
  );
}
