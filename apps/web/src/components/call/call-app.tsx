"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { InCall, type LeaveReason } from "./in-call";
import { PreJoin, type JoinChoices } from "./prejoin";

type Phase =
  | { kind: "prejoin" }
  | { kind: "waiting"; choices: JoinChoices; tick: number }
  | {
      kind: "call";
      url: string;
      token: string;
      isHost: boolean;
      screenShare: "everyone" | "host";
      choices: JoinChoices;
    }
  | { kind: "done"; message: string; rejoin: boolean };

type EnterReply =
  | {
      kind: "admitted";
      url: string;
      token: string;
      isHost: boolean;
      screenShare: "everyone" | "host";
    }
  | { kind: "waiting" }
  | { kind: "refused"; reason: string }
  | { kind: "full" }
  | { kind: "not_configured" }
  | { error: string };

const REFUSED: Record<string, string> = {
  denied: "The host did not let you in.",
  removed: "The host removed you from this meeting.",
  locked: "The host has locked this meeting, so nobody new can join right now.",
  cancelled: "The host cancelled this meeting.",
  ended: "This meeting has ended.",
  passcode: "This meeting needs a passcode. Reload the page to enter it.",
  sign_in: "Please enter your name to join.",
};

const LEFT: Record<LeaveReason, string> = {
  left: "You left the meeting.",
  removed: "The host removed you from this meeting.",
  ended: "The host ended the meeting for everyone.",
  error: "The connection to the meeting was lost.",
};

/** Pre-join, lobby and call, in one page at the meeting link (F3, F4, F6). */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center px-5">
          <Link href="/" aria-label="Connect home" className="rounded-md">
            <Logo />
          </Link>
        </div>
      </header>
      <main id="main" className="flex flex-1 flex-col justify-center">
        {children}
      </main>
    </>
  );
}

export function CallApp(props: {
  code: string;
  title: string;
  hostName: string;
  isHost: boolean;
  isGuest: boolean;
  goesToLobby: boolean;
  defaultName: string;
  tip?: { id: string; title: string; body: string } | null;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "prejoin" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const enter = useCallback(
    async (choices: JoinChoices) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/meetings/${props.code}/enter`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: choices.name }),
        });
        const reply = (await res.json()) as EnterReply;
        if ("error" in reply) throw new Error(reply.error);
        switch (reply.kind) {
          case "admitted":
            setPhase({
              kind: "call",
              url: reply.url,
              token: reply.token,
              isHost: reply.isHost,
              screenShare: reply.screenShare,
              choices,
            });
            return;
          case "waiting":
            setPhase({ kind: "waiting", choices, tick: Date.now() });
            return;
          case "refused":
            setPhase({
              kind: "done",
              message: REFUSED[reply.reason] ?? "You cannot join this meeting.",
              rejoin: false,
            });
            return;
          case "full":
            setError("The lobby is full right now. Please try again in a few minutes.");
            setPhase({ kind: "prejoin" });
            return;
          case "not_configured":
            setError("Video calls are not set up on this server yet.");
            setPhase({ kind: "prejoin" });
            return;
        }
      } catch {
        setError("Something went wrong. Check your connection and try again.");
        setPhase({ kind: "prejoin" });
      } finally {
        setBusy(false);
      }
    },
    [props.code],
  );

  // While waiting in the lobby, ask again every 2.5 seconds until the host decides.
  const waitingTick = phase.kind === "waiting" ? phase.tick : null;
  const waitingChoices = phase.kind === "waiting" ? phase.choices : null;
  useEffect(() => {
    if (waitingTick === null || !waitingChoices) return;
    timer.current = setTimeout(() => void enter(waitingChoices), 2500);
    return () => clearTimeout(timer.current);
  }, [waitingTick, waitingChoices, enter]);

  if (phase.kind === "call") {
    return (
      <InCall
        code={props.code}
        title={props.title}
        url={phase.url}
        token={phase.token}
        isHost={phase.isHost}
        screenShare={phase.screenShare}
        choices={phase.choices}
        tip={props.tip}
        onLeave={(reason) =>
          setPhase({
            kind: "done",
            message: LEFT[reason],
            rejoin: reason === "left" || reason === "error",
          })
        }
      />
    );
  }
  if (phase.kind === "done") {
    return (
      <Frame>
        <div className="mx-auto max-w-md px-5 py-20 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">{phase.message}</h1>
          <div className="mt-6 flex justify-center gap-3">
            {phase.rejoin ? (
              <button
                type="button"
                onClick={() => setPhase({ kind: "prejoin" })}
                className="h-10 rounded-md border border-border-strong px-4 font-medium"
              >
                Rejoin
              </button>
            ) : null}
            <Link
              href={props.isGuest ? "/" : "/home"}
              className="inline-flex h-10 items-center rounded-md bg-accent px-4 font-medium text-on-accent"
            >
              {props.isGuest ? "Go to Connect" : "Back to Home"}
            </Link>
          </div>
        </div>
      </Frame>
    );
  }
  if (phase.kind === "waiting") {
    return (
      <Frame>
        <div className="mx-auto max-w-md px-5 py-20" role="status" aria-live="polite">
          <p className="text-sm text-muted">Meeting with {props.hostName}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{props.title}</h1>
          <div className="mt-6 rounded-lg border border-border-subtle bg-raised p-5">
            <p className="font-semibold">Waiting for the host to let you in</p>
            <p className="mt-1 text-sm text-text-2">
              The host has been told you are here. You can stay on this page.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              clearTimeout(timer.current);
              setPhase({ kind: "prejoin" });
            }}
            className="mt-4 h-10 rounded-md border border-border-strong px-4 font-medium"
          >
            Leave
          </button>
        </div>
      </Frame>
    );
  }
  return (
    <Frame>
      <PreJoin
        title={props.title}
        hostName={props.hostName}
        isGuest={props.isGuest}
        defaultName={props.defaultName}
        busy={busy}
        note={error ?? (props.goesToLobby ? "The host will let you in." : undefined)}
        buttonLabel={
          props.isHost ? "Start meeting" : props.goesToLobby ? "Ask to join" : "Join now"
        }
        onJoin={(choices) => void enter(choices)}
      />
    </Frame>
  );
}
