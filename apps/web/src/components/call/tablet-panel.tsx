"use client";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/meetings/copy-button";

type Way = { link: string; qr: string };

/** The way to the call's whiteboard on a second device, with a pen, while the call stays here. */
export function TabletPanel({ code }: { code: string }) {
  const [way, setWay] = useState<Way | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let gone = false;
    void (async () => {
      const res = await fetch(`/api/meetings/${code}/board/link`, { method: "POST" }).catch(
        () => null,
      );
      const body = res?.ok ? ((await res.json().catch(() => null)) as Way | null) : null;
      if (gone) return;
      setWay(body);
      setFailed(!body);
    })();
    return () => {
      gone = true;
    };
  }, [code, attempt]);

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4 text-[0.9375rem]">
      <p className="text-[#b6bfcd]">
        Scan this with your tablet and sign in as yourself. Everyone sees what you write there.
      </p>
      {way ? (
        <>
          {/* A picture made by our own server: nothing to load, nothing to resize. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={way.qr}
            alt="QR code that opens the whiteboard"
            className="aspect-square w-full max-w-64 rounded-lg bg-white"
          />
          <div className="dark text-text">
            <CopyButton text={way.link} />
          </div>
        </>
      ) : failed ? (
        <div role="alert">
          <p>The code could not be loaded.</p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
            className="h-11 font-medium text-[#8ab4f8] underline"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="aspect-square w-full max-w-64 rounded-lg bg-white/10" />
      )}
    </div>
  );
}
