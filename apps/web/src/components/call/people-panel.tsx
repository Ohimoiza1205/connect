"use client";
import { Track, type Participant } from "livekit-client";
import { useState } from "react";
import { CallIcon } from "./icons";
import { CopyLink, MissingPeople } from "./missing";
import { peopleInOrder } from "./people-order";
import { isModRole, type Permissions, type Waiting } from "./roles";
import { ReportInCall } from "./report-in-call";
import { CallAvatar } from "./tile";
import { permissionAllows } from "./share";

export type ModerateBody = { action: string; identity?: string; trackSid?: string };

const PERMISSION_BOXES = [
  { key: "chat", label: "Send chat messages", on: "chat_on", off: "chat_off" },
  { key: "unmute", label: "Unmute themselves", on: "unmute_on", off: "unmute_off" },
  { key: "camera", label: "Turn on their video", on: "camera_on", off: "camera_off" },
  { key: "share", label: "Share their screen", on: "share_everyone", off: "share_host" },
] as const;

export function PeoplePanel(props: {
  everyone: Participant[];
  localId: string;
  hands: Set<string>;
  isHost: boolean;
  isMod: boolean;
  waiting: Waiting[];
  locked: boolean;
  perms: Permissions;
  /** The whiteboard is open and only the hosts draw, so a pen can be given to one person. */
  choosePens: boolean;
  /** Who is shown large, for everyone or only here (D-083). */
  large: { spot: string | null; pin: string | null };
  onSpot: (id: string | null) => void;
  onPin: (id: string | null) => void;
  onPick: () => void;
  code: string;
  /** A call between two people: its link is nobody else's to use. */
  direct: boolean;
  onDecide: (id: string, admit: boolean) => void;
  onModerate: (body: ModerateBody) => Promise<void>;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [about, setAbout] = useState<{ id: string; name: string; account: boolean } | null>(null);
  const [find, setFind] = useState("");
  const roleOf = (p: Participant) => p.attributes.role;
  const allowed = (key: (typeof PERMISSION_BOXES)[number]["key"]) =>
    key === "share" ? props.perms.share === "everyone" : props.perms[key];
  const shown = peopleInOrder(
    props.everyone.map((p) => ({ p, name: p.name ?? "", me: p.isLocal, role: roleOf(p) })),
    props.everyone.length > 10 ? find : "",
  ).map((x) => x.p);
  if (about) {
    const me = props.everyone.find((p) => p.isLocal);
    return (
      <ReportInCall
        name={about.name}
        code={props.code}
        identity={about.id}
        canBlock={about.account && me !== undefined && roleOf(me) !== "guest"}
        onClose={() => setAbout(null)}
      />
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 text-[0.9375rem]">
      {props.isMod && props.waiting.length > 0 ? (
        <section aria-labelledby="lobby-h" className="mb-4 rounded-lg bg-[#33373d] p-3">
          <div className="flex items-center">
            <h3 id="lobby-h" className="flex-1 font-semibold">
              Waiting to join ({props.waiting.length})
            </h3>
            {props.waiting.length > 1 ? (
              <button
                type="button"
                onClick={() => props.onDecide("all", true)}
                className="h-11 rounded-md px-3 font-medium text-[#8ab4f8] hover:bg-white/10"
              >
                Admit all
              </button>
            ) : null}
          </div>
          <ul>
            {props.waiting.map((w) => (
              <li key={w.id} className="flex items-center gap-1 py-1.5">
                <span className="min-w-0 flex-1 truncate">
                  {w.displayName}
                  <span className="block text-sm text-[#b6bfcd]">
                    {w.role === "guest" ? "Guest" : "Signed in, not invited"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => props.onDecide(w.id, false)}
                  className="h-11 rounded-md px-3 text-[#8ab4f8] hover:bg-white/10"
                >
                  Deny<span className="sr-only"> {w.displayName}</span>
                </button>
                <button
                  type="button"
                  onClick={() => props.onDecide(w.id, true)}
                  className="h-11 rounded-full bg-accent px-4 font-medium text-on-accent"
                >
                  Admit<span className="sr-only"> {w.displayName}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {props.everyone.length > 10 ? (
        <input
          type="search"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          placeholder="Find a person"
          aria-label="Find a person"
          className="mb-2 h-11 w-full rounded-lg border border-[#667082] bg-[#0f1319] px-3"
        />
      ) : null}
      {shown.length === 0 ? (
        <p role="status" className="py-2 text-[#b6bfcd]">
          Nobody with this name.
        </p>
      ) : null}
      <ul>
        {shown.map((p) => {
          const mic = p.getTrackPublication(Track.Source.Microphone);
          const cam = p.getTrackPublication(Track.Source.Camera);
          const isMuted = !mic || mic.isMuted;
          const r = roleOf(p);
          const canManage = props.isMod && !p.isLocal && r !== "host";
          const mayTalk = permissionAllows(p.permissions, "microphone");
          const act = (action: string, trackSid?: string) => {
            setOpen(null);
            void props.onModerate({ action, identity: p.identity, trackSid });
          };
          return (
            <li key={p.identity} className="py-1.5">
              <div className="flex items-center gap-2">
                <CallAvatar participant={p} size="2.5rem" />
                <span className="min-w-0 flex-1 truncate">
                  {p.isLocal ? `${p.name} (You)` : p.name}
                  <span className="block text-sm text-[#b6bfcd]">
                    {[
                      r === "host"
                        ? "Host"
                        : r === "cohost"
                          ? "Co-host"
                          : r === "guest" && !p.name?.endsWith("(Guest)")
                            ? "Guest"
                            : "",
                      props.choosePens && p.attributes.draw ? "Can draw" : "",
                      props.hands.has(p.identity) ? "Hand raised" : "",
                      isMuted ? "Muted" : "",
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </span>
                {!p.isLocal ? (
                  <button
                    type="button"
                    aria-expanded={open === p.identity}
                    onClick={() => setOpen((o) => (o === p.identity ? null : p.identity))}
                    className="grid size-11 place-items-center rounded-md text-[#b6bfcd] hover:bg-white/10"
                  >
                    <CallIcon name="more" size={18} />
                    <span className="sr-only">More options for {p.name}</span>
                  </button>
                ) : null}
              </div>
              {!p.isLocal && open === p.identity ? (
                <div className="ml-12 flex flex-wrap gap-x-4">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(null);
                      props.onPin(props.large.pin === p.identity ? null : p.identity);
                    }}
                    className="min-h-11 text-[#8ab4f8]"
                  >
                    {props.large.pin === p.identity ? "Stop showing large" : "Show large for me"}
                  </button>
                  {props.isMod && !props.direct ? (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(null);
                        props.onSpot(props.large.spot === p.identity ? null : p.identity);
                      }}
                      className="min-h-11 text-[#8ab4f8]"
                    >
                      {props.large.spot === p.identity
                        ? "Stop showing large for everyone"
                        : "Show large for everyone"}
                    </button>
                  ) : null}
                  {canManage ? (
                    <>
                      {mic && !mic.isMuted ? (
                        <button
                          type="button"
                          onClick={() => act("mute", mic.trackSid)}
                          className="min-h-11 text-[#8ab4f8]"
                        >
                          Mute
                        </button>
                      ) : null}
                      {cam && !cam.isMuted ? (
                        <button
                          type="button"
                          onClick={() => act("stop_video", cam.trackSid)}
                          className="min-h-11 text-[#8ab4f8]"
                        >
                          Stop video
                        </button>
                      ) : null}
                      {props.choosePens && r !== "cohost" ? (
                        <button
                          type="button"
                          onClick={() => act(p.attributes.draw ? "revoke_draw" : "allow_draw")}
                          className="min-h-11 text-[#8ab4f8]"
                        >
                          {p.attributes.draw ? "Stop drawing" : "Let draw"}
                        </button>
                      ) : null}
                      {!props.perms.unmute && r !== "cohost" ? (
                        <button
                          type="button"
                          onClick={() => act(mayTalk ? "revoke_talk" : "allow_talk")}
                          className="min-h-11 text-[#8ab4f8]"
                        >
                          {mayTalk ? "Stop letting talk" : "Allow to talk"}
                        </button>
                      ) : null}
                      {props.isHost && r !== "guest" ? (
                        <button
                          type="button"
                          onClick={() => act(r === "cohost" ? "uncohost" : "cohost")}
                          className="min-h-11 text-[#8ab4f8]"
                        >
                          {r === "cohost" ? "Remove co-host" : "Make co-host"}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => act("remove")}
                        className="min-h-11 text-[#f28b82]"
                      >
                        Remove from meeting
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(null);
                      setAbout({
                        id: p.identity,
                        name: p.name ?? "this person",
                        account: r !== "guest",
                      });
                    }}
                    className="min-h-11 text-[#f28b82]"
                  >
                    {r === "guest" ? "Report" : "Block or report"}
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {props.direct ? null : (
        <div className="mt-3">
          <CopyLink />
        </div>
      )}
      {props.isHost ? (
        <MissingPeople
          code={props.code}
          present={props.everyone.length + props.waiting.length}
          guests={props.everyone.some((p) => roleOf(p) === "guest")}
        />
      ) : null}
      {props.isMod && !props.direct ? (
        <button
          type="button"
          onClick={props.onPick}
          className="mt-4 h-11 w-full rounded-full border border-[#667082] font-medium hover:bg-white/10"
        >
          Pick someone at random
        </button>
      ) : null}
      {props.isMod ? (
        <details className="group mt-5 border-t border-[#3c4043] pt-2">
          <summary className="flex min-h-12 cursor-pointer list-none items-center rounded-md font-semibold [&::-webkit-details-marker]:hidden">
            <span className="flex-1">Meeting controls</span>
            <span aria-hidden="true" className="text-[#b6bfcd] group-open:rotate-180">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="m6 9 6 6 6-6" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
          </summary>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                for (const p of props.everyone) {
                  const mic = p.getTrackPublication(Track.Source.Microphone);
                  if (!p.isLocal && mic && !mic.isMuted && !isModRole(roleOf(p)))
                    void props.onModerate({
                      action: "mute",
                      identity: p.identity,
                      trackSid: mic.trackSid,
                    });
                }
              }}
              className="h-11 flex-1 rounded-full border border-[#667082] font-medium hover:bg-white/10"
            >
              Mute all
            </button>
            <button
              type="button"
              onClick={() => void props.onModerate({ action: props.locked ? "unlock" : "lock" })}
              className="h-11 flex-1 rounded-full border border-[#667082] font-medium hover:bg-white/10"
            >
              {props.locked ? "Unlock meeting" : "Lock meeting"}
            </button>
          </div>
          <fieldset className="mt-4">
            <legend className="mb-1 text-[#b6bfcd]">Everyone may</legend>
            {PERMISSION_BOXES.map((box) => (
              <label key={box.key} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  checked={allowed(box.key)}
                  onChange={(e) =>
                    void props.onModerate({ action: e.target.checked ? box.on : box.off })
                  }
                  className="size-5"
                />
                {box.label}
              </label>
            ))}
          </fieldset>
          {props.isHost ? (
            <button
              type="button"
              onClick={() => void props.onModerate({ action: "end" })}
              className="mt-3 h-11 w-full rounded-md border border-[#5c2b29] font-medium text-[#f6aea9] hover:bg-white/10"
            >
              End meeting for everyone
            </button>
          ) : null}
        </details>
      ) : null}
    </div>
  );
}
