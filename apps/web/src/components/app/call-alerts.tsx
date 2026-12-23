"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  alertState,
  keepAlerts,
  sendTest,
  turnOff,
  turnOn,
  type AlertState,
} from "@/lib/call-alerts";

const WAIT = "connect.alerts-later";

function useAlerts(userId: string, serverKey: string) {
  const [state, setState] = useState<AlertState | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  useEffect(() => {
    let gone = false;
    const look = () =>
      void alertState()
        .then((s) => gone || setState(s))
        .catch(() => gone || setState("off"));
    look();
    // They may have come back from the browser's own settings.
    window.addEventListener("focus", look);
    return () => {
      gone = true;
      window.removeEventListener("focus", look);
    };
  }, []);
  async function run(work: () => Promise<AlertState | void>, done: string) {
    setBusy(true);
    setSaid("");
    try {
      const next = await work();
      if (next) setState(next);
      setSaid(next === "on" || !next ? done : "");
    } catch {
      setSaid("That did not work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  const SENT =
    "A test is on its way. If you do not see it, look at this device's sound and focus settings.";
  return {
    state,
    busy,
    said,
    on: () =>
      run(async () => {
        const next = await turnOn(userId, serverKey);
        if (next === "on") await sendTest();
        return next;
      }, SENT),
    off: () =>
      run(async () => {
        await turnOff();
        return "off";
      }, ""),
    test: () => run(sendTest, SENT),
  };
}

const PROMISE =
  "It shows a message, even if Connect is not on the screen. It does not ring like a phone, and it can come late.";
const BLOCKED =
  "Your browser is blocking this. Open its settings for this site, allow notifications, then come back here.";
const APPLE =
  "On iPhone and iPad, first add Connect to your Home Screen: press Share, then Add to Home Screen. Open Connect from there and come back to this page.";

/** Settings: whether this device shows an alert when someone calls (D-059). */
export function CallAlerts({ userId, serverKey }: { userId: string; serverKey: string }) {
  const { state, busy, said, on, off, test } = useAlerts(userId, serverKey);
  const words = {
    none: "This browser cannot do this. You still see missed calls in Connect.",
    home_screen: APPLE,
    blocked: BLOCKED,
    off: `${PROMISE} Only turn it on on a device that is yours: the caller's name can show on the locked screen.`,
    on: "On for this device. On a computer, keep your browser open.",
  };
  return (
    <div>
      <h3 className="font-semibold">When someone calls</h3>
      {/* The room is kept while the browser is asked, so nothing below jumps. */}
      <p className="mt-1 min-h-12 text-text-2">{state ? words[state] : ""}</p>
      {state === "off" ? (
        <Button className="mt-3 min-h-12" disabled={busy} onClick={() => void on()}>
          Show an alert when someone calls
        </Button>
      ) : state === "on" ? (
        <div className="mt-3 flex flex-wrap gap-2.5">
          <Button
            variant="secondary"
            className="min-h-12"
            disabled={busy}
            onClick={() => void test()}
          >
            Send a test
          </Button>
          <Button variant="ghost" className="min-h-12" disabled={busy} onClick={() => void off()}>
            Turn off
          </Button>
        </div>
      ) : null}
      <p role="status" className="mt-2 text-text-2 empty:hidden">
        {said}
      </p>
    </div>
  );
}

/**
 * Next to a missed call on Home, once: that is when it is clear what this is for. Shown only where
 * it can be turned on right here. "Not now" is for good on this device.
 */
export function CallAlertOffer({ userId, serverKey }: { userId: string; serverKey: string }) {
  const { state, busy, said, on } = useAlerts(userId, serverKey);
  const [later, setLater] = useState(true);
  const [turned, setTurned] = useState(false);
  useEffect(() => {
    try {
      const said = localStorage.getItem(WAIT) !== null;
      queueMicrotask(() => setLater(said));
    } catch {
      // Storage is off: they would be asked every time, so they are not asked at all.
    }
  }, []);
  if (later || (state !== "off" && !turned)) return null;
  return (
    <div className="mt-3 rounded-lg bg-surface px-4 py-3.5">
      {state === "on" ? null : (
        <>
          <p className="font-medium">Know when someone calls</p>
          <p className="mt-0.5 text-text-2">
            This device can show an alert when Connect is closed.
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <Button
              className="min-h-11"
              disabled={busy}
              onClick={() => {
                setTurned(true);
                void on();
              }}
            >
              Show alerts
            </Button>
            <Button
              variant="ghost"
              className="min-h-11"
              onClick={() => {
                localStorage.setItem(WAIT, "1");
                setLater(true);
              }}
            >
              Not now
            </Button>
          </div>
        </>
      )}
      <p role="status" className="text-text-2 empty:hidden">
        {state === "blocked" ? BLOCKED : said}
      </p>
    </div>
  );
}

/** In the app's frame: keeps alerts on after signing in again on the same device. */
export function KeepAlerts({ userId }: { userId: string }) {
  useEffect(() => void keepAlerts(userId), [userId]);
  return null;
}
