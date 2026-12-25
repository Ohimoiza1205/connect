"use client";
import { keepGuestName } from "@/lib/guest-name";
import { askFeedback } from "@/lib/feedback";
import type { BeginsAt } from "./begins";
import { firstName } from "@/lib/names";
import { learnTime } from "@/lib/right-time";
import { takeFocus } from "@/lib/take-focus";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/app/avatar";
import { clearCallIntent, peekCallIntent } from "@/lib/call-intent";
import { IncomingCall } from "./incoming-call";
import { PulseProvider } from "@/components/app/pulse";
import type { PulseState } from "@/server/home/pulse";
import { leaveCallHistory } from "./back-button";
import { CallOver, NOT_REACHED } from "./call-over";
import type { Other } from "./calling";
import { Button, buttonVariants } from "@/components/ui/button";
import type { ChatLine } from "./chat-panel";
import type { LessonKeeper } from "./lesson-keeper";
import { InCall, type Admitted } from "./in-call";
import { ShareLesson } from "@/components/classes/share-lesson";
import { OnceForm } from "@/components/ui/once-form";
import { startPractice } from "@/server/actions/meetings";
import type { BoardCopy } from "@/components/board/export";
import { KeepBoard } from "./keep-board";
import { PreJoin, type JoinChoices } from "./prejoin";

type Phase =
  | { kind: "prejoin" }
  | { kind: "waiting"; choices: JoinChoices; tick: number; hostHere: boolean }
  | { kind: "call"; admitted: Admitted; choices: JoinChoices; arrival: string | null }
  | {
      kind: "done";
      message: string;
      rejoin: boolean;
      inside: boolean;
      lost?: boolean;
      /** The call never began: something between this device and the call is in the way. */
      unreached?: boolean;
      /** The connection went: they are brought back like this when it returns. */
      again?: JoinChoices;
    };

type EnterReply =
  | ({ kind: "admitted" } & Admitted)
  | { kind: "waiting"; hostHere: boolean }
  | { kind: "refused"; reason: string }
  | { kind: "full"; network?: true }
  | { kind: "not_configured" }
  | { error: string };

const REFUSED: Record<string, string> = {
  denied: "The host did not let you in. You can ask again in a few minutes.",
  removed: "The host removed you from this meeting.",
  locked: "The host has locked this meeting, so nobody new can join right now.",
  cancelled: "The host cancelled this meeting.",
  ended: "This meeting has ended.",
  passcode: "This meeting needs a passcode. Reload the page to enter it.",
  guests_paused:
    "Joining without an account is paused on Connect for now. Sign in, then open the link again.",
  sign_in: "Please enter your name to join.",
};

/** How long to wait before each way back in. Longer each time, for a connection that comes and goes. */
const RETURN_AFTER = [1500, 3000, 8000, 15_000, 20_000];

const NO_NEWS: PulseState = {
  call: null,
  notifications: 0,
  messages: 0,
  messagesAt: null,
  live: [],
};

/** Before and after a call people can be called, as everywhere else in Connect. */
function Reachable({ signedIn, children }: { signedIn: boolean; children: React.ReactNode }) {
  return signedIn ? (
    <PulseProvider initial={NO_NEWS}>
      {children}
      <IncomingCall />
    </PulseProvider>
  ) : (
    children
  );
}

function Frame({ signedIn, children }: { signedIn: boolean; children: React.ReactNode }) {
  return (
    <Reachable signedIn={signedIn}>
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center px-5 flat:h-10">
          <Link href="/" aria-label="Connect home" className="rounded-md">
            <Logo />
          </Link>
        </div>
      </header>
      <main id="main" className="flex flex-1 flex-col md:justify-center">
        {children}
      </main>
    </Reachable>
  );
}

/** After a practice call: on to a real one. */
function PracticeOver() {
  return (
    <div className="mx-auto w-full max-w-[30rem] px-5 py-16">
      <h1
        ref={takeFocus}
        tabIndex={-1}
        className="text-[1.75rem] leading-tight font-semibold tracking-tight outline-none"
      >
        Practice finished
      </h1>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link href="/meetings/new" className={buttonVariants({ size: "lg" })}>
          Schedule a meeting
        </Link>
        <OnceForm action={startPractice}>
          <Button type="submit" variant="secondary" size="lg">
            Practice again
          </Button>
        </OnceForm>
      </div>
      <Link
        href="/home"
        className="mt-4 inline-flex min-h-11 items-center font-medium text-accent hover:underline"
      >
        Back to Home
      </Link>
    </div>
  );
}

/** Pre-join, lobby and call, in one page at the meeting link (F3, F4, F6). */
export function CallApp(props: {
  code: string;
  title: string;
  hostName: string;
  /** For someone who is early: when it begins. */
  when: BeginsAt | null;
  isHost: boolean;
  isGuest: boolean;
  /** A call with a pretend student, to try everything (D-095). */
  practice: boolean;
  /** New accounts are only for invited people now (D-072). */
  inviteOnly: boolean;
  goesToLobby: boolean;
  defaultName: string;
  recordingBy?: string | null;
  recordingKind?: "local" | "lesson";
  tip?: { id: string; title: string; body: string } | null;
  userId: string | null;
  /** Where a signed-in person can look back at this meeting. */
  meetingId: string;
  /** For a class meeting: the class, to go back to. */
  /** The class this meeting belongs to, for someone who is in it. */
  classroom: { id: string; name: string; teacher: boolean } | null;
  /** A call to one person: the other of the two. */
  other: Other | null;
  invited: number;
  /** People in the call now, told only to those who can walk in. */
  peopleHere: number;
  /** The whiteboard, for a host who is in the call on another device. */
  boardHere: string | null;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "prejoin" });
  const [busy, setBusy] = useState(false);
  const [chat, setChat] = useState<ChatLine[]>([]);
  const keeper = useRef<LessonKeeper | null>(null);
  /** The lesson this person kept until they left, to look at. */
  const [kept, setKept] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The whiteboard as it was when it was last seen. In this page only. */
  const [board, setBoard] = useState<BoardCopy | null>(null);
  // Pressed Call or Answer a moment ago: no second press on this page.
  const [intent] = useState(() => (props.other ? peekCallIntent() : null));
  const [opening, setOpening] = useState(intent !== null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** When this page went back into the call by itself. */
  const returns = useRef<number[]>([]);
  const lately = () => returns.current.filter((t) => Date.now() - t < 3 * 60_000).length;
  /** Not again and again: a call that keeps breaking off waits for a press. */
  const mayReturn = (choices: JoinChoices | undefined) =>
    choices !== undefined && lately() < RETURN_AFTER.length;

  /** Was in the call and went to another of its rooms, so a failed way in is a lost connection. */
  const moved = useRef(false);

  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  /** Counts the ways in. Whoever chooses anew is not taken in with what they chose before. */
  const run = useRef(0);
  const choose = () => {
    run.current++;
    setBusy(false);
    setPhase({ kind: "prejoin" });
  };
  const enter = useCallback(
    async (choices: JoinChoices, arrival: string | null = null, patience = 1) => {
      const mine = ++run.current;
      const over = () => gone.current || mine !== run.current;
      setBusy(true);
      setError(null);
      try {
        const ask = () =>
          fetch(`/api/meetings/${props.code}/enter`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: choices.name }),
          }).catch(() => null);
        let res = await ask();
        // Someone in the lobby or changing rooms is already in: no answer does not send them away.
        for (let left = patience; left > 0 && (!res || res.status >= 502); left--) {
          await new Promise((again) => setTimeout(again, 2000));
          if (over()) return;
          res = await ask();
        }
        if (over()) return;
        if (!res) throw new Error("no_answer");
        learnTime(res);
        const reply = (await res.json()) as EnterReply;
        if (over()) return;
        if ("error" in reply) throw new Error(reply.error);
        if (props.isGuest) keepGuestName(choices.name);
        switch (reply.kind) {
          case "admitted":
            setPhase({ kind: "call", admitted: reply, choices, arrival });
            return;
          case "waiting":
            setPhase({ kind: "waiting", choices, tick: Date.now(), hostHere: reply.hostHere });
            return;
          case "refused":
            setPhase({
              kind: "done",
              message: REFUSED[reply.reason] ?? "You cannot join this meeting.",
              rejoin: false,
              inside: false,
            });
            return;
          case "full":
            setError(
              reply.network
                ? "Many guests have joined from your network in the last hour. Sign in to join now, or try again later."
                : "The lobby is full right now. Try again in a few minutes.",
            );
            setPhase({ kind: "prejoin" });
            return;
          case "not_configured":
            setError("Video calls are not set up on this server yet.");
            setPhase({ kind: "prejoin" });
            return;
        }
      } catch {
        if (over()) return;
        setError("Something went wrong. Check your connection and try again.");
        setPhase({ kind: "prejoin" });
      } finally {
        if (!over()) {
          setOpening(false);
          setBusy(false);
        }
      }
    },
    [props.code, props.isGuest],
  );

  const started = useRef(false);
  useEffect(() => {
    if (!intent || started.current) return;
    started.current = true;
    clearCallIntent();
    void enter({ micOn: true, camOn: intent.camOn, name: props.defaultName });
  }, [intent, enter, props.defaultName]);

  // While waiting in the lobby, ask again every 2.5 seconds until the host decides.
  const waitingTick = phase.kind === "waiting" ? phase.tick : null;
  const waitingChoices = phase.kind === "waiting" ? phase.choices : null;
  useEffect(() => {
    if (waitingTick === null || !waitingChoices) return;
    timer.current = setTimeout(() => void enter(waitingChoices, null, 60), 2500);
    return () => clearTimeout(timer.current);
  }, [waitingTick, waitingChoices, enter]);

  // Dropped: back in by itself, for as long as somebody can be expected to still want that.
  const back = phase.kind === "done" ? phase.again : undefined;
  useEffect(() => {
    if (!back) return;
    let soon: ReturnType<typeof setTimeout> | undefined;
    const dropped = Date.now();
    const go = () => {
      clearTimeout(soon);
      soon = setTimeout(() => {
        // By the clock: a laptop that was shut in between stops its timers, not the time.
        if (Date.now() - dropped > 5 * 60_000) return;
        returns.current.push(Date.now());
        void enter(back, null, 15);
      }, RETURN_AFTER[lately()] ?? 20_000);
    };
    if (navigator.onLine) go();
    else window.addEventListener("online", go, { once: true });
    const tooLate = setTimeout(() => {
      window.removeEventListener("online", go);
      setPhase((p) => (p.kind === "done" ? { ...p, again: undefined } : p));
    }, 5 * 60_000);
    return () => {
      clearTimeout(soon);
      clearTimeout(tooLate);
      window.removeEventListener("online", go);
    };
  }, [back, enter]);

  // Left for good: the lesson they kept ends here. While they are brought back in, it goes on.
  const { code } = props;
  const left = phase.kind === "prejoin" || (phase.kind === "done" && !phase.again);
  useEffect(() => {
    const keeps = keeper.current;
    if (!left || !keeps) return;
    keeper.current = null;
    setKept(keeps.id);
    void fetch(`/api/meetings/${code}/replay`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "stop" }),
    })
      .catch(() => null)
      .then(() => keeps.finish());
  }, [left, code]);

  if (phase.kind === "call") {
    return (
      <InCall
        code={props.code}
        title={props.title}
        key={phase.admitted.token}
        admitted={phase.admitted}
        choices={phase.choices}
        arrival={phase.arrival}
        tip={props.tip}
        direct={
          props.other
            ? { meetingId: props.meetingId, other: props.other, caller: props.isHost }
            : null
        }
        chat={chat}
        setChat={setChat}
        invited={props.invited}
        className={props.classroom?.name ?? null}
        signedIn={!props.isGuest}
        practice={props.practice}
        onBoardLeft={setBoard}
        keeper={keeper}
        onMove={(choices, arrival) => {
          moved.current = true;
          void enter(choices, arrival, 30);
        }}
        onLeave={(why, again) => {
          leaveCallHistory();
          // Back too early, while the connection still comes and goes: that is no reason to give up.
          const wasIn = moved.current || returns.current.length > 0;
          const reason = why === "unreached" && wasIn ? "error" : why;
          if (props.practice && (reason === "left" || reason === "ended")) {
            void fetch(`/api/meetings/${props.code}/practice`, {
              method: "POST",
              keepalive: true,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ do: "end" }),
            }).catch(() => undefined);
            setPhase({ kind: "done", message: "", rejoin: false, inside: true });
            return;
          }
          // Signing out this device from another one also ends the call here (D-063).
          if (reason === "removed" && !props.isGuest) {
            void fetch("/api/me/pulse", { cache: "no-store" })
              .then((r) => {
                if (r.status !== 401) return;
                setPhase((p) =>
                  p.kind === "done" ? { ...p, message: "This device was signed out" } : p,
                );
              })
              .catch(() => undefined);
          }
          const next = again ?? (reason === "error" && wasIn ? phase.choices : undefined);
          setPhase({
            kind: "done",
            message: {
              left: `You left ${props.title}`,
              removed: "The host removed you from this meeting",
              ended: props.isHost
                ? "The meeting has ended for everyone"
                : `${props.hostName} ended the meeting`,
              elsewhere: "You joined from another tab or device",
              error: "You were disconnected",
              unreached: "The call did not connect",
            }[reason],
            rejoin: reason !== "removed" && reason !== "ended",
            unreached: reason === "unreached",
            inside: reason !== "removed",
            lost: reason === "error",
            again: mayReturn(next) ? next : undefined,
          });
        }}
      />
    );
  }
  if (opening && props.other) {
    return (
      <main
        id="main"
        className="flex h-dvh flex-col items-center justify-center gap-5 bg-[#0f1319] px-5 text-center text-[#eef1f6]"
      >
        <Avatar id={props.other.id} name={props.other.name} size={144} />
        <h1 className="text-[1.75rem] leading-tight font-semibold wrap-anywhere">
          {props.other.name}
        </h1>
        <p role="status" className="text-xl text-[#b6bfcd]">
          {props.isHost ? "Calling" : "Connecting"}
        </p>
      </main>
    );
  }
  if (phase.kind === "done" && props.other) {
    return (
      <Reachable signedIn={!props.isGuest}>
        <CallOver
          other={props.other}
          lost={phase.lost}
          unreached={phase.unreached}
          returning={phase.again !== undefined}
          onRejoin={() => (phase.again ? void enter(phase.again, null, 3) : choose())}
        />
      </Reachable>
    );
  }
  if (phase.kind === "done" && props.practice && !phase.rejoin) {
    return (
      <Frame signedIn>
        <PracticeOver />
      </Frame>
    );
  }
  if (phase.kind === "done") {
    return (
      <Frame signedIn={!props.isGuest}>
        <div className="mx-auto w-full max-w-[30rem] px-5 py-16">
          <h1
            ref={takeFocus}
            tabIndex={-1}
            className="text-[1.75rem] leading-tight font-semibold tracking-tight wrap-anywhere outline-none"
          >
            {phase.message}
          </h1>
          <p role="status" className="mt-3 text-lg text-text-2 empty:hidden">
            {phase.unreached
              ? NOT_REACHED
              : phase.again
                ? "You rejoin when the connection returns."
                : ""}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {phase.rejoin ? (
              <Button size="lg" onClick={choose}>
                {phase.unreached ? "Try again" : "Rejoin"}
              </Button>
            ) : null}
            {props.isGuest ? null : (
              <Link
                href={props.classroom ? `/classes/${props.classroom.id}` : "/home"}
                className={buttonVariants({
                  variant: phase.rejoin ? "secondary" : "primary",
                  size: "lg",
                })}
              >
                Back to {props.classroom?.name ?? "Home"}
              </Link>
            )}
          </div>
          {board && phase.inside ? <KeepBoard board={board} title={props.title} /> : null}
          {kept ? (
            <Link
              href={`/lessons/${kept}`}
              className="mt-6 inline-flex min-h-11 items-center gap-2 font-medium text-accent hover:underline"
            >
              Open the lesson replay
            </Link>
          ) : null}
          {props.classroom?.teacher && phase.inside ? (
            <ShareLesson
              classId={props.classroom.id}
              className={props.classroom.name}
              fresh
              style="mt-10 border-t border-border-subtle pt-7"
            />
          ) : null}
          {props.isGuest ? (
            <div className="mt-8 border-t border-border-subtle pt-6">
              <p className="text-text-2">
                You can close this page. To call{" "}
                {props.hostName ? firstName(props.hostName) : "people"} yourself next time, make a
                free account.{" "}
                {props.inviteOnly
                  ? "Connect is by invitation for now: it works with the email address this meeting was sent to."
                  : "Sign in with your email address."}
              </p>
              <Link
                href="/sign-up"
                className={buttonVariants({
                  variant: "secondary",
                  size: "lg",
                  className: "mt-4",
                })}
              >
                Create an account
              </Link>
            </div>
          ) : phase.inside ? (
            <Link
              href={`/meetings/${props.meetingId}`}
              className="mt-4 inline-flex min-h-11 items-center font-medium text-accent hover:underline"
            >
              Notes, to-dos and whiteboard
            </Link>
          ) : null}
          <p className="mt-6 text-sm text-text-2">
            Did something not work?{" "}
            <button type="button" onClick={askFeedback} className="text-accent underline">
              Tell us
            </button>
          </p>
          <p className="mt-2 text-sm text-text-2">
            Did someone make you uncomfortable?{" "}
            <Link href={props.isGuest ? "/contact" : "/report"} className="text-accent underline">
              {props.isGuest ? "Write to us" : "Block or report them"}
            </Link>
          </p>
        </div>
      </Frame>
    );
  }
  const first = firstName(props.hostName);
  return (
    <Frame signedIn={!props.isGuest}>
      <PreJoin
        code={props.code}
        title={props.other ? `Call with ${props.other.name}` : props.title}
        hostName={props.other || props.isHost ? null : props.hostName}
        when={props.when}
        isGuest={props.isGuest}
        defaultName={props.defaultName}
        recordingBy={props.recordingBy}
        recordingKind={props.recordingKind}
        busy={busy}
        userId={props.userId}
        waiting={
          phase.kind === "waiting"
            ? {
                text: phase.hostHere
                  ? `${first} can see that you are here`
                  : `${first} is not here yet. We told them that someone is waiting.`,
                onLeave: () => {
                  clearTimeout(timer.current);
                  choose();
                },
              }
            : null
        }
        note={
          error ??
          (props.goesToLobby
            ? `${first} will let you in.`
            : props.peopleHere > 0
              ? props.peopleHere === 1
                ? "1 person is here"
                : `${props.peopleHere} people are here`
              : undefined)
        }
        buttonLabel={
          props.other
            ? "Join the call"
            : props.isHost
              ? props.practice
                ? "Start practice call"
                : props.peopleHere > 0
                  ? "Join now"
                  : "Start meeting"
              : props.goesToLobby
                ? "Ask to join"
                : "Join now"
        }
        boardHere={props.boardHere}
        onJoin={(choices) => void enter(choices)}
      />
    </Frame>
  );
}
