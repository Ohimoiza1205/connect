"use client";

import { useRef, useState } from "react";
import { AutoVideo } from "./auto-video";
import { clips } from "./media";
import { PauseButton } from "./pause-button";

/*
 * Both sides of the lobby (D-044). The visitor plays the guest on the left and the host on the
 * right, with the words the app really uses, so nobody needs the feature explained. It runs in
 * the page only.
 */

type Door = "outside" | "waiting" | "in" | "denied";

const guest = clips.family;

export function TwoSidesOfTheDoor() {
  const [door, setDoor] = useState<Door>("outside");
  const inside = door === "in";
  const root = useRef<HTMLDivElement>(null);

  /** Moves on and hands keyboard focus to the button that comes next. */
  function go(next: Door) {
    setDoor(next);
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>(next === "waiting" ? "[data-admit]" : "[data-guest-next]")
        ?.focus({ preventScroll: true }),
    );
  }

  return (
    <div className="door" ref={root}>
      <div className="door-side">
        <h3 className="door-label">What your guest sees</h3>
        <div className="door-guest" data-door={door}>
          <div className="relative aspect-video overflow-hidden rounded-[10px]">
            <AutoVideo clip={guest} />
          </div>
          <div className="flex min-h-[8.5rem] flex-col justify-between gap-4 px-1 pt-4">
            <div>
              <p className="text-lg font-semibold tracking-tight">
                {door === "outside" && "Sunday call with Sam"}
                {door === "waiting" && "Waiting for the host to let you in"}
                {door === "in" && "You are in"}
                {door === "denied" && "The host did not let you in"}
              </p>
              <p className="mt-1 text-text-2">
                {door === "outside" && "Joining as Grandma and Grandpa. No account, no download."}
                {door === "waiting" && "Now be the host, on the other side."}
                {door === "in" && "That was all of it: one link, one button."}
                {door === "denied" && "They only ever saw this page, never the call."}
              </p>
            </div>
            <div>
              {door === "outside" ? (
                <button
                  type="button"
                  data-guest-next
                  className="site-button"
                  onClick={() => go("waiting")}
                >
                  Ask to join
                </button>
              ) : door === "waiting" ? (
                <span className="door-waiting" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              ) : (
                <button
                  type="button"
                  data-guest-next
                  className="site-button site-button-quiet"
                  onClick={() => go("outside")}
                >
                  Try it again
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="door-side">
        <div className="flex items-start justify-between">
          <h3 className="door-label">What the host sees</h3>
          <div className="-mt-2">
            <PauseButton />
          </div>
        </div>
        <div className="door-host">
          <div role="list" aria-label="On the call" className="door-tiles" data-in={inside}>
            {[clips.sam, clips.ana].map((c) => (
              <div key={c.id} role="listitem" className="stage-face">
                <AutoVideo clip={c} />
                <span className="stage-name">{c.name}</span>
              </div>
            ))}
            <div role="listitem" className="stage-face door-arrival" aria-hidden={!inside}>
              <AutoVideo clip={guest} still={!inside} />
              <span className="stage-name">{guest.name}</span>
            </div>
          </div>
          <div className="door-knock" data-on={door === "waiting"} inert={door !== "waiting"}>
            <span className="size-11 shrink-0 overflow-hidden rounded-full">
              <AutoVideo clip={guest} still />
            </span>
            <p className="min-w-0 flex-1">
              <span className="block font-semibold">{guest.name}</span>
              <span className="block text-sm text-muted">Waiting in the lobby</span>
            </p>
            <div className="flex gap-2 max-sm:w-full">
              <button
                type="button"
                className="site-button site-button-quiet max-sm:flex-1"
                onClick={() => go("denied")}
              >
                Deny
              </button>
              <button
                type="button"
                data-admit
                className="site-button max-sm:flex-1"
                onClick={() => go("in")}
              >
                Admit
              </button>
            </div>
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {door === "waiting" && `${guest.name} are waiting in the lobby. Admit or deny them.`}
        {door === "in" && `${guest.name} joined the sample call.`}
        {door === "denied" && `${guest.name} were not let in.`}
      </p>
    </div>
  );
}
