"use client";
import {
  ConnectionQuality,
  DisconnectReason,
  Room,
  RoomEvent,
  Track,
  type Participant,
  type RemoteParticipant,
} from "livekit-client";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { dismissTip } from "@/server/actions/meetings";
import {
  EFFECTS,
  applyEffect,
  effectsSupported,
  saveEffect,
  savedEffect,
  type EffectId,
} from "./effects";
import { CallIcon, type IconName } from "./icons";
import {
  MAX_TILES,
  encodeCallMessage,
  gridColumns,
  initials,
  parseCallMessage,
  type CallMessage,
} from "./layout";
import { BoardStage } from "./board-stage";
import { ShareStage } from "./share-stage";
import { currentPresenter, permissionAllowsShare, screenShareSupported } from "./share";
import type { JoinChoices } from "./prejoin";

const PANEL_TITLES = {
  none: "",
  chat: "Meeting chat",
  people: "People",
  effects: "Backgrounds and effects",
} as const;

function sendMessage(room: Room, m: CallMessage) {
  return room.localParticipant.publishData(encodeCallMessage(m), { reliable: true });
}

type ChatLine = { id: string; from: string; text: string; at: Date; mine: boolean };
type Waiting = { id: string; displayName: string; role: string };

export type LeaveReason = "left" | "removed" | "ended" | "error";

/**
 * The call screen (Phase 08): gallery, bottom toolbar, People and Chat panels, host controls.
 * Plain and static, as in Meet, Teams and Zoom (D-025).
 */
export function InCall(props: {
  code: string;
  title: string;
  url: string;
  token: string;
  isHost: boolean;
  screenShare: "everyone" | "host";
  choices: JoinChoices;
  tip?: { id: string; title: string; body: string } | null;
  onLeave: (reason: LeaveReason) => void;
}) {
  const room = useMemo(
    () =>
      new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: { resolution: { width: 1280, height: 720 } },
        audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true },
      }),
    [],
  );
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [panel, setPanel] = useState<"none" | "people" | "chat" | "effects">("none");
  const [effect, setEffect] = useState<EffectId>("none");
  const [rememberEffect, setRememberEffect] = useState(false);
  const [effectError, setEffectError] = useState<string | null>(null);
  const [showTip, setShowTip] = useState(false);
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [unread, setUnread] = useState(0);
  const [hands, setHands] = useState<Set<string>>(new Set());
  const [banner, setBanner] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [locked, setLocked] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [boardOpen, setBoardOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [layout, setLayout] = useState<"gallery" | "speaker">("gallery");
  const [shareSetting, setShareSetting] = useState(props.screenShare);
  // When each person started sharing, so the newest share takes the stage.
  const [shareStarted, setShareStarted] = useState<ReadonlyMap<string, number>>(new Map());
  const [lastSpeaker, setLastSpeaker] = useState<string | null>(null);
  const markShare = (identity: string) =>
    setShareStarted((m) => new Map(m).set(identity, Date.now()));
  const boardRef = useRef(false);
  useEffect(() => {
    boardRef.current = boardOpen;
  }, [boardOpen]);
  const panelRef = useRef(panel);
  const handRef = useRef(false);
  const onLeave = props.onLeave;
  useEffect(() => {
    panelRef.current = panel;
  }, [panel]);
  useEffect(() => {
    handRef.current = hands.has(room.localParticipant.identity);
  }, [hands, room]);

  useEffect(() => {
    let alive = true;
    const update = () => alive && refresh();
    room
      .on(RoomEvent.ParticipantConnected, (p) => {
        update();
        setAnnounce(`${p.name ?? "Someone"} joined`);
        // Tell newcomers that our hand is up (hands are not stored anywhere).
        if (handRef.current) void sendMessage(room, { t: "hand", up: true });
        // The host tells newcomers that the whiteboard is open.
        if (props.isHost && boardRef.current) void sendMessage(room, { t: "board", open: true });
      })
      .on(RoomEvent.ParticipantDisconnected, (p) => {
        setHands((h) => {
          const next = new Set(h);
          next.delete(p.identity);
          return next;
        });
        setAnnounce(`${p.name ?? "Someone"} left`);
        update();
      })
      .on(RoomEvent.TrackPublished, (pub, p) => {
        if (pub.source === Track.Source.ScreenShare) {
          markShare(p.identity);
          // One presenter at a time, as in Meet: a new share replaces yours.
          if (room.localParticipant.isScreenShareEnabled) {
            void room.localParticipant.setScreenShareEnabled(false).then(update);
            setNotice(`${p.name ?? "Someone"} started presenting, so your share stopped.`);
          }
          setAnnounce(`${p.name ?? "Someone"} is presenting`);
        }
        update();
      })
      .on(RoomEvent.TrackUnpublished, update)
      .on(RoomEvent.ParticipantPermissionsChanged, (_prev, p) => {
        if (p.isLocal && !permissionAllowsShare(p.permissions)) {
          if (p.isScreenShareEnabled) {
            void room.localParticipant.setScreenShareEnabled(false).then(update);
            setNotice("The host turned off screen sharing for participants.");
          }
        }
        update();
      })
      .on(RoomEvent.TrackSubscribed, update)
      .on(RoomEvent.TrackUnsubscribed, update)
      .on(RoomEvent.TrackMuted, (pub, p) => {
        // The host stopped this person's share (the server mutes it; we then end it here).
        if (p.isLocal && pub.source === Track.Source.ScreenShare) {
          void room.localParticipant.setScreenShareEnabled(false).then(update);
          setNotice("The host stopped your screen share.");
        }
        update();
      })
      .on(RoomEvent.TrackUnmuted, update)
      .on(RoomEvent.LocalTrackPublished, update)
      .on(RoomEvent.LocalTrackUnpublished, update)
      .on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        const remote = speakers.find((sp) => !sp.isLocal);
        if (remote) setLastSpeaker(remote.identity);
        update();
      })
      .on(RoomEvent.ConnectionQualityChanged, (q, p) => {
        if (p.isLocal) {
          setBanner(
            q === ConnectionQuality.Poor || q === ConnectionQuality.Lost
              ? "Your connection is weak. Video quality is lowered so you can still hear everyone."
              : null,
          );
        }
        update();
      })
      .on(RoomEvent.Reconnecting, () => setBanner("Connection lost. Reconnecting..."))
      .on(RoomEvent.Reconnected, () => setBanner(null))
      .on(RoomEvent.AudioPlaybackStatusChanged, () => setAudioBlocked(!room.canPlaybackAudio))
      .on(RoomEvent.DataReceived, (payload, participant) => {
        const msg = parseCallMessage(payload);
        if (!msg || !participant) return;
        if (msg.t === "board") {
          // Only the host opens or closes the board for everyone. The role comes from the
          // server-signed media token, so a participant cannot pretend to be the host.
          if (participant.attributes.role !== "host") return;
          setBoardOpen(msg.open);
          setAnnounce(
            msg.open ? "The host opened the whiteboard" : "The host closed the whiteboard",
          );
        } else if (msg.t === "hand") {
          setHands((h) => {
            const next = new Set(h);
            if (msg.up) next.add(participant.identity);
            else next.delete(participant.identity);
            return next;
          });
          if (msg.up) setAnnounce(`${participant.name} raised their hand`);
        } else if (msg.t === "chat") {
          setChat((c) => [
            ...c.slice(-199),
            {
              id: msg.id,
              from: participant.name ?? "Someone",
              text: msg.text,
              at: new Date(),
              mine: false,
            },
          ]);
          if (panelRef.current !== "chat") setUnread((n) => n + 1);
          setAnnounce(`Message from ${participant.name}: ${msg.text}`);
        }
      })
      .on(RoomEvent.Disconnected, (reason) => {
        if (!alive) return;
        if (reason === DisconnectReason.PARTICIPANT_REMOVED) onLeave("removed");
        else if (reason === DisconnectReason.ROOM_DELETED) onLeave("ended");
        else if (reason === DisconnectReason.CLIENT_INITIATED) onLeave("left");
        else onLeave("error");
      });

    async function start() {
      try {
        await room.connect(props.url, props.token);
        await Promise.all([
          room.localParticipant
            .setMicrophoneEnabled(props.choices.micOn, { deviceId: props.choices.micId })
            .catch(() => undefined),
          room.localParticipant
            .setCameraEnabled(props.choices.camOn, { deviceId: props.choices.camId })
            .catch(() => undefined),
        ]);
        setAudioBlocked(!room.canPlaybackAudio);
        const saved = savedEffect();
        if (saved !== "none" && effectsSupported()) {
          setEffect(saved);
          setRememberEffect(true);
        }
        update();
      } catch {
        if (alive) onLeave("error");
      }
    }
    void start();
    return () => {
      alive = false;
      void room.disconnect();
    };
    // The room is created once per call; props are fixed for its lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  // Keep the chosen background on the camera, also after the camera is turned off and on.
  const cameraTrack = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;
  useEffect(() => {
    if (!cameraTrack || !effectsSupported()) return;
    applyEffect(cameraTrack, effect).catch(() =>
      setEffectError("Background effects could not start on this device."),
    );
  }, [cameraTrack, effect]);

  // One tip per call, never in the first two minutes or while the person is talking (D-026).
  useEffect(() => {
    if (!props.tip) return;
    const timer = setInterval(() => {
      if (!room.localParticipant.isSpeaking) {
        setShowTip(true);
        clearInterval(timer);
      }
    }, 120_000);
    return () => clearInterval(timer);
  }, [props.tip, room]);

  // Short notices (share stopped, not allowed) fade after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // The host sees who is waiting in the lobby (polled every 3 seconds).
  useEffect(() => {
    if (!props.isHost) return;
    let stop = false;
    async function poll() {
      const res = await fetch(`/api/meetings/${props.code}/lobby`, { cache: "no-store" }).catch(
        () => null,
      );
      if (res?.ok && !stop) {
        const data = (await res.json()) as { waiting: Waiting[]; locked: boolean };
        setWaiting((prev) => {
          if (data.waiting.length > prev.length)
            setAnnounce(`${data.waiting.length} waiting in the lobby`);
          return data.waiting;
        });
        setLocked(data.locked);
      }
    }
    void poll();
    const timer = setInterval(poll, 3000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [props.isHost, props.code]);

  const local = room.localParticipant;
  const everyone: Participant[] = [local, ...Array.from(room.remoteParticipants.values())];
  const micOn = local.isMicrophoneEnabled;
  const camOn = local.isCameraEnabled;
  const narrow = typeof window !== "undefined" && window.innerWidth < 640;
  const shown = everyone.slice(0, MAX_TILES);
  const cols = gridColumns(shown.length, narrow);
  const sharing = everyone
    .filter((p) => p.getTrackPublication(Track.Source.ScreenShare))
    .map((p) => p.identity);
  const presenterId = currentPresenter(sharing, shareStarted);
  const presenter = everyone.find((p) => p.identity === presenterId) ?? null;
  const shareSid = presenter?.getTrackPublication(Track.Source.ScreenShare)?.trackSid;
  const canShareHere = typeof window !== "undefined" && screenShareSupported(navigator);
  const sharingNow = local.isScreenShareEnabled;
  const speaker =
    layout === "speaker" && everyone.length > 1
      ? (everyone.find((p) => p.identity === lastSpeaker && !p.isLocal) ??
        everyone.find((p) => !p.isLocal) ??
        null)
      : null;

  async function post(path: "lobby" | "moderate", body: object) {
    await fetch(`/api/meetings/${props.code}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  async function decide(attendeeId: string, admit: boolean) {
    setWaiting((w) => (attendeeId === "all" ? [] : w.filter((x) => x.id !== attendeeId)));
    await post("lobby", { attendeeId, admit });
  }
  async function toggleHand() {
    const up = !hands.has(local.identity);
    setHands((h) => {
      const next = new Set(h);
      if (up) next.add(local.identity);
      else next.delete(local.identity);
      return next;
    });
    await sendMessage(room, { t: "hand", up });
  }
  async function sendChat(text: string) {
    const clean = text.trim().slice(0, 2000);
    if (!clean) return;
    const id = crypto.randomUUID();
    await sendMessage(room, { t: "chat", id, text: clean });
    setChat((c) => [
      ...c.slice(-199),
      { id, from: "You", text: clean, at: new Date(), mine: true },
    ]);
  }

  async function toggleShare() {
    if (local.isScreenShareEnabled) {
      await local.setScreenShareEnabled(false).catch(() => undefined);
      refresh();
      return;
    }
    if (!permissionAllowsShare(local.permissions)) {
      setNotice("Only the host can share their screen in this meeting.");
      return;
    }
    try {
      await local.setScreenShareEnabled(true, {
        audio: true,
        selfBrowserSurface: "exclude",
        surfaceSwitching: "include",
        systemAudio: "include",
        contentHint: "detail",
      });
      markShare(local.identity);
    } catch (e) {
      // Closing the browser's picker is not an error worth showing.
      if (!(e instanceof Error && e.name === "NotAllowedError")) {
        setNotice("Your screen could not be shared. Please try again.");
      }
    }
    refresh();
  }

  function toggleBoard() {
    const open = !boardOpen;
    setBoardOpen(open);
    if (props.isHost) void sendMessage(room, { t: "board", open });
  }

  return (
    <div className="flex h-dvh flex-col bg-[#1b1c1f] text-[#e8eaed]">
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>
      <AudioRenderer room={room} />
      {audioBlocked ? (
        <div className="flex items-center justify-center gap-3 bg-[#33415c] px-4 py-2 text-sm">
          Your browser paused the sound.
          <button
            type="button"
            onClick={() => void room.startAudio()}
            className="rounded-md bg-white px-3 py-1 font-medium text-[#1b1c1f]"
          >
            Turn on sound
          </button>
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1 gap-3 p-3">
        <main className="relative flex min-w-0 flex-1 flex-col" aria-label="Video">
          {banner ? (
            <p
              role="alert"
              className="absolute top-2 left-1/2 z-10 -translate-x-1/2 rounded-md bg-[#fff5db] px-4 py-2 text-sm font-medium text-[#5c4200] shadow"
            >
              {banner}
            </p>
          ) : null}
          {props.isHost && waiting.length > 0 && panel !== "people" ? (
            <div className="absolute top-2 right-2 z-10 flex items-center gap-3 rounded-lg border border-[#44474c] bg-[#2d2f33] px-4 py-3 shadow-lg">
              <div className="text-sm">
                <p className="font-semibold">
                  {waiting.length === 1 ? "1 person is" : `${waiting.length} people are`} waiting in
                  the lobby
                </p>
                <p className="text-[#bdc1c6]">
                  {waiting
                    .slice(0, 3)
                    .map((w) => w.displayName)
                    .join(", ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanel("people")}
                className="text-sm font-medium text-[#8ab4f8]"
              >
                View lobby
              </button>
              <button
                type="button"
                onClick={() => void decide("all", true)}
                className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white"
              >
                Admit all
              </button>
            </div>
          ) : null}
          {presenter || boardOpen || speaker ? (
            <div className="flex min-h-0 flex-1 gap-2">
              {presenter ? (
                <ShareStage
                  key={shareSid ?? presenter.identity}
                  room={room}
                  presenter={presenter}
                  isHost={props.isHost}
                  onStopOwn={() => void toggleShare()}
                  onStopTheirs={(trackSid) =>
                    void post("moderate", {
                      action: "stop_share",
                      identity: presenter.identity,
                      trackSid,
                    })
                  }
                />
              ) : boardOpen ? (
                <BoardStage
                  code={props.code}
                  userName={local.name ?? "Guest"}
                  onClose={toggleBoard}
                />
              ) : speaker ? (
                <section className="flex min-h-0 min-w-0 flex-1" aria-label="Speaker">
                  <Tile participant={speaker} hand={hands.has(speaker.identity)} />
                </section>
              ) : null}
              {/* Other video moves to a narrow strip beside the stage. */}
              <section
                className="hidden w-48 shrink-0 flex-col gap-2 overflow-y-auto lg:flex"
                aria-label="Other video"
              >
                {shown
                  .filter((p) => p !== speaker)
                  .slice(0, 6)
                  .map((p) => (
                    <div key={p.identity} className="aspect-video shrink-0">
                      <Tile participant={p} hand={hands.has(p.identity)} />
                    </div>
                  ))}
              </section>
            </div>
          ) : (
            <div
              className="grid min-h-0 flex-1 gap-2"
              style={{
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gridAutoRows: "1fr",
              }}
            >
              {shown.map((p) => (
                <Tile key={p.identity} participant={p} hand={hands.has(p.identity)} />
              ))}
            </div>
          )}
          {everyone.length > MAX_TILES ? (
            <p className="pt-2 text-center text-sm text-[#bdc1c6]">
              +{everyone.length - MAX_TILES} more in the call
            </p>
          ) : null}
        </main>
        {panel !== "none" ? (
          <aside
            className="flex w-full max-w-[22rem] flex-col rounded-lg bg-[#25272b] max-sm:fixed max-sm:inset-0 max-sm:z-20 max-sm:max-w-none max-sm:rounded-none"
            aria-label={PANEL_TITLES[panel]}
          >
            <div className="flex items-center justify-between px-4 pt-3 pb-2">
              <h2 className="text-base font-semibold">
                {panel === "people" ? `People (${everyone.length})` : PANEL_TITLES[panel]}
              </h2>
              <button
                type="button"
                onClick={() => setPanel("none")}
                aria-label="Close panel"
                className="grid size-9 place-items-center rounded-md text-[#bdc1c6] hover:bg-white/10"
              >
                <CallIcon name="x" size={18} />
              </button>
            </div>
            {panel === "chat" ? (
              <ChatPanel lines={chat} onSend={sendChat} />
            ) : panel === "effects" ? (
              <EffectsPanel
                effect={effect}
                remember={rememberEffect}
                error={effectError}
                cameraOn={camOn}
                onChoose={(id) => {
                  setEffectError(null);
                  setEffect(id);
                  saveEffect(id, rememberEffect);
                }}
                onRemember={(on) => {
                  setRememberEffect(on);
                  saveEffect(effect, on);
                }}
              />
            ) : (
              <PeoplePanel
                everyone={everyone}
                localId={local.identity}
                hands={hands}
                isHost={props.isHost}
                waiting={waiting}
                locked={locked}
                hostOnlyShare={shareSetting === "host"}
                onDecide={decide}
                onModerate={async (body) => {
                  if (body.action === "lock" || body.action === "unlock")
                    setLocked(body.action === "lock");
                  if (body.action === "share_host" || body.action === "share_everyone")
                    setShareSetting(body.action === "share_host" ? "host" : "everyone");
                  await post("moderate", body);
                }}
              />
            )}
          </aside>
        ) : null}
      </div>
      {notice ? (
        <p
          role="alert"
          className="mx-auto mb-1 rounded-md bg-[#2d2f33] px-4 py-2 text-sm shadow-lg"
        >
          {notice}
        </p>
      ) : null}
      {showTip && props.tip ? (
        <aside
          aria-labelledby="call-tip"
          className="mx-auto mb-1 w-full max-w-md rounded-lg border border-[#4a4d52] bg-[#2d2f33] px-4 py-3 shadow-lg"
        >
          <p id="call-tip" className="font-semibold">
            Tip: {props.tip.title}
          </p>
          <p className="mt-1 text-sm text-[#dadce0]">{props.tip.body}</p>
          <form
            action={async (formData) => {
              setShowTip(false);
              await dismissTip(formData);
            }}
            className="mt-3 flex items-center gap-3"
          >
            <input type="hidden" name="tipId" value={props.tip.id} />
            <label className="mr-auto flex items-center gap-2 text-sm text-[#bdc1c6]">
              <input type="checkbox" name="never" className="size-4" />
              Don&apos;t show tips again
            </label>
            <button
              type="submit"
              className="rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-white"
            >
              OK
            </button>
          </form>
        </aside>
      ) : null}
      <div
        className="flex h-20 shrink-0 items-center gap-1 px-2 sm:gap-2 sm:px-3"
        role="toolbar"
        aria-label="Call controls"
      >
        <p className="hidden w-64 truncate text-sm lg:block">{props.title}</p>
        <div className="flex flex-1 items-center justify-center gap-1 sm:gap-1.5">
          <ToolButton
            icon={micOn ? "mic" : "micOff"}
            label={micOn ? "Mute" : "Unmute"}
            warn={!micOn}
            pressed={!micOn}
            onClick={() => void local.setMicrophoneEnabled(!micOn).then(refresh)}
          />
          <ToolButton
            icon={camOn ? "cam" : "camOff"}
            label={camOn ? "Stop video" : "Start video"}
            warn={!camOn}
            pressed={!camOn}
            onClick={() => void local.setCameraEnabled(!camOn).then(refresh)}
          />
          <ToolButton
            icon="hand"
            label={hands.has(local.identity) ? "Lower hand" : "Raise hand"}
            pressed={hands.has(local.identity)}
            onClick={() => void toggleHand()}
          />
          {canShareHere ? (
            <ToolButton
              icon="share"
              label={sharingNow ? "Stop sharing" : "Share screen"}
              pressed={sharingNow}
              onClick={() => void toggleShare()}
            />
          ) : null}
          <ToolButton
            icon="effects"
            label="Effects"
            pressed={panel === "effects"}
            onClick={() => setPanel((p) => (p === "effects" ? "none" : "effects"))}
          />
          <ToolButton icon="board" label="Whiteboard" pressed={boardOpen} onClick={toggleBoard} />
          <button
            type="button"
            onClick={() => {
              void room.disconnect();
            }}
            className="ml-1 flex min-w-14 flex-col items-center gap-0.5 rounded-md bg-[#d93025] px-3 py-1.5 text-xs text-white hover:bg-[#b3261e]"
          >
            <CallIcon name="end" />
            <span className="max-sm:sr-only">Leave</span>
          </button>
        </div>
        <div className="flex items-center gap-1">
          <span className="max-sm:hidden">
            <ToolButton
              icon="speaker"
              label="Speaker view"
              plain
              pressed={layout === "speaker"}
              onClick={() => setLayout((l) => (l === "speaker" ? "gallery" : "speaker"))}
            />
          </span>
          <ToolButton
            icon="chat"
            label="Chat"
            plain
            pressed={panel === "chat"}
            badge={unread}
            onClick={() => {
              setPanel((p) => (p === "chat" ? "none" : "chat"));
              setUnread(0);
            }}
          />
          <ToolButton
            icon="people"
            label="People"
            plain
            pressed={panel === "people"}
            badge={props.isHost ? waiting.length : 0}
            onClick={() => setPanel((p) => (p === "people" ? "none" : "people"))}
          />
        </div>
      </div>
    </div>
  );
}

function ToolButton(props: {
  icon: IconName;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  warn?: boolean;
  plain?: boolean;
  badge?: number;
}) {
  const base = props.plain ? "" : "bg-[#2d2f33]";
  const state = props.warn
    ? "!bg-[#5c2b29] text-[#f28b82]"
    : props.pressed
      ? "!bg-[#33415c] text-[#aecbfa]"
      : "";
  return (
    <button
      type="button"
      aria-pressed={props.pressed}
      onClick={props.onClick}
      className={`relative flex min-w-10 flex-col items-center gap-0.5 rounded-md px-1.5 py-1.5 text-xs sm:min-w-16 sm:px-2 hover:bg-white/10 ${base} ${state}`}
    >
      <CallIcon name={props.icon} />
      <span className="max-sm:sr-only">{props.label}</span>
      {props.badge ? (
        <span className="absolute top-0.5 right-2 rounded-full bg-accent px-1.5 text-[10px] font-semibold text-white">
          {props.badge}
          <span className="sr-only"> new</span>
        </span>
      ) : null}
    </button>
  );
}

function Tile({ participant, hand }: { participant: Participant; hand: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pub = participant.getTrackPublication(Track.Source.Camera);
  const track = pub?.track && !pub.isMuted ? pub.track : null;
  const micPub = participant.getTrackPublication(Track.Source.Microphone);
  const muted = !micPub || micPub.isMuted;
  const name = participant.isLocal ? "You" : (participant.name ?? "Guest");
  const poor = participant.connectionQuality === ConnectionQuality.Poor;

  useEffect(() => {
    const el = videoRef.current;
    if (!track || !el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);

  return (
    <div
      className={`relative size-full min-h-0 overflow-hidden rounded-lg bg-[#3c4043] ${participant.isSpeaking ? "ring-3 ring-accent ring-inset" : ""}`}
    >
      {track ? (
        <video
          ref={videoRef}
          className={`size-full object-cover ${participant.isLocal ? "-scale-x-100" : ""}`}
          muted
          playsInline
        />
      ) : (
        <div className="grid size-full place-items-center">
          <span
            aria-hidden="true"
            className="grid size-16 place-items-center rounded-full bg-[#5f6368] text-2xl font-semibold text-white"
          >
            {initials(participant.name ?? "?")}
          </span>
        </div>
      )}
      {hand ? (
        <span className="absolute top-2 left-2 grid place-items-center rounded bg-[#fbbc04] p-1 text-[#202124]">
          <CallIcon name="hand" size={16} />
          <span className="sr-only">Hand raised</span>
        </span>
      ) : null}
      <span className="absolute bottom-2 left-2 flex max-w-[90%] items-center gap-1 truncate rounded bg-black/55 px-2 py-0.5 text-xs font-medium text-white">
        {muted ? (
          <span className="text-[#f28b82]">
            <CallIcon name="micOff" size={14} />
            <span className="sr-only">Muted</span>
          </span>
        ) : null}
        {name}
        {poor ? <span className="text-[#fdd663]"> (weak connection)</span> : null}
      </span>
    </div>
  );
}

/** Plays everyone else's microphone. Hidden: sound has no visual. */
function AudioRenderer({ room }: { room: Room }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const attach = (track: Track) => {
      if (track.kind !== Track.Kind.Audio) return;
      const el = track.attach();
      host.appendChild(el);
    };
    const detach = (track: Track) => {
      if (track.kind === Track.Kind.Audio) track.detach().forEach((el) => el.remove());
    };
    room.on(RoomEvent.TrackSubscribed, attach).on(RoomEvent.TrackUnsubscribed, detach);
    return () => {
      room.off(RoomEvent.TrackSubscribed, attach).off(RoomEvent.TrackUnsubscribed, detach);
    };
  }, [room]);
  return <div ref={ref} hidden />;
}

function ChatPanel({
  lines,
  onSend,
}: {
  lines: ChatLine[];
  onSend: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lines.length]);
  const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  return (
    <>
      <div
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4"
        tabIndex={0}
        role="log"
        aria-label="Messages"
      >
        <p className="text-xs text-[#9aa0a6]">
          Messages are only seen by people in the call and are not saved after it ends.
        </p>
        {lines.map((l) => (
          <div key={l.id}>
            <p className="text-xs">
              <span className="font-semibold">{l.from}</span>{" "}
              <span className="text-[#9aa0a6]">{time.format(l.at)}</span>
            </p>
            <p className="text-sm break-words whitespace-pre-wrap text-[#dadce0]">{l.text}</p>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form
        className="flex gap-2 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void onSend(text);
          setText("");
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          Message everyone
        </label>
        <input
          id="chat-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          placeholder="Send a message to everyone"
          className="h-10 min-w-0 flex-1 rounded-md border border-[#44474c] bg-[#1b1c1f] px-3 text-sm text-white placeholder:text-[#9aa0a6]"
        />
        <button
          type="submit"
          aria-label="Send"
          className="grid size-10 place-items-center rounded-md text-[#bdc1c6] hover:bg-white/10"
        >
          <CallIcon name="send" size={18} />
        </button>
      </form>
    </>
  );
}

function PeoplePanel(props: {
  everyone: Participant[];
  localId: string;
  hands: Set<string>;
  isHost: boolean;
  waiting: Waiting[];
  locked: boolean;
  hostOnlyShare: boolean;
  onDecide: (id: string, admit: boolean) => void;
  onModerate: (body: {
    action: "mute" | "remove" | "lock" | "unlock" | "end" | "share_host" | "share_everyone";
    identity?: string;
    trackSid?: string;
  }) => Promise<void>;
}) {
  const role = (p: Participant) => {
    try {
      return (JSON.parse(p.metadata ?? "{}") as { role?: string }).role;
    } catch {
      return undefined;
    }
  };
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 text-sm">
      {props.isHost ? (
        <div className="mb-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              for (const p of props.everyone) {
                const mic = p.getTrackPublication(Track.Source.Microphone);
                if (!p.isLocal && mic && !mic.isMuted)
                  void props.onModerate({
                    action: "mute",
                    identity: p.identity,
                    trackSid: mic.trackSid,
                  });
              }
            }}
            className="rounded-md border border-[#44474c] bg-[#2d2f33] px-3 py-1.5"
          >
            Mute all
          </button>
          <button
            type="button"
            onClick={() => void props.onModerate({ action: props.locked ? "unlock" : "lock" })}
            className="rounded-md border border-[#44474c] bg-[#2d2f33] px-3 py-1.5"
            aria-pressed={props.locked}
          >
            {props.locked ? "Unlock meeting" : "Lock meeting"}
          </button>
          <button
            type="button"
            onClick={() => void props.onModerate({ action: "end" })}
            className="rounded-md border border-[#5c2b29] bg-[#2d2f33] px-3 py-1.5 text-[#f28b82]"
          >
            End meeting for everyone
          </button>
          <label className="flex w-full items-center gap-2 pt-1">
            <input
              type="checkbox"
              checked={props.hostOnlyShare}
              onChange={(e) =>
                void props.onModerate({
                  action: e.target.checked ? "share_host" : "share_everyone",
                })
              }
              className="size-4"
            />
            Only hosts can share their screen
          </label>
        </div>
      ) : null}
      {props.isHost ? (
        <>
          <h3 className="mt-3 mb-1 text-xs font-semibold tracking-wide text-[#9aa0a6] uppercase">
            Waiting in lobby ({props.waiting.length})
          </h3>
          {props.waiting.length === 0 ? <p className="text-[#9aa0a6]">Nobody is waiting.</p> : null}
          <ul>
            {props.waiting.map((w) => (
              <li key={w.id} className="flex items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1 truncate">
                  {w.displayName}
                  <span className="block text-xs text-[#9aa0a6]">
                    {w.role === "guest" ? "Guest" : "Signed in, not invited"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => props.onDecide(w.id, false)}
                  className="px-2 py-1 text-[#8ab4f8]"
                >
                  Deny<span className="sr-only"> {w.displayName}</span>
                </button>
                <button
                  type="button"
                  onClick={() => props.onDecide(w.id, true)}
                  className="rounded-md bg-accent px-3 py-1 font-medium text-white"
                >
                  Admit<span className="sr-only"> {w.displayName}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <h3 className="mt-4 mb-1 text-xs font-semibold tracking-wide text-[#9aa0a6] uppercase">
        In this call ({props.everyone.length})
      </h3>
      <ul>
        {props.everyone.map((p) => {
          const mic = p.getTrackPublication(Track.Source.Microphone);
          const isMuted = !mic || mic.isMuted;
          const r = role(p);
          return (
            <li key={p.identity} className="flex items-center gap-2 py-1.5">
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-[#5f6368] text-xs font-semibold"
              >
                {initials(p.name ?? "?")}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {p.isLocal ? `${p.name} (You)` : p.name}
                <span className="block text-xs text-[#9aa0a6]">
                  {[
                    r === "host" ? "Host" : r === "guest" ? "Guest" : "",
                    props.hands.has(p.identity) ? "Hand raised" : "",
                    isMuted ? "Muted" : "",
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </span>
              {props.isHost && !p.isLocal ? (
                <>
                  {mic && !mic.isMuted ? (
                    <button
                      type="button"
                      onClick={() =>
                        void props.onModerate({
                          action: "mute",
                          identity: p.identity,
                          trackSid: mic.trackSid,
                        })
                      }
                      className="px-2 py-1 text-[#8ab4f8]"
                    >
                      Mute<span className="sr-only"> {p.name}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() =>
                      void props.onModerate({ action: "remove", identity: p.identity })
                    }
                    className="px-2 py-1 text-[#f28b82]"
                  >
                    Remove<span className="sr-only"> {p.name}</span>
                  </button>
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EffectsPanel(props: {
  effect: EffectId;
  remember: boolean;
  error: string | null;
  cameraOn: boolean;
  onChoose: (id: EffectId) => void;
  onRemember: (on: boolean) => void;
}) {
  if (!effectsSupported()) {
    return (
      <p className="px-4 text-sm text-[#bdc1c6]">
        This browser cannot run background effects. Chrome, Edge and recent Safari can.
      </p>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 text-sm">
      {!props.cameraOn ? (
        <p className="mb-3 text-[#bdc1c6]">Turn on your camera to see the effect.</p>
      ) : null}
      {props.error ? (
        <p role="alert" className="mb-3 text-[#fdd663]">
          {props.error}
        </p>
      ) : null}
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Background">
        {EFFECTS.map((e) => (
          <button
            key={e.id}
            type="button"
            aria-pressed={props.effect === e.id}
            onClick={() => props.onChoose(e.id)}
            className={`flex flex-col gap-1 rounded-md p-1 text-xs ${props.effect === e.id ? "text-[#8ab4f8] ring-2 ring-[#8ab4f8]" : "text-[#bdc1c6] hover:bg-white/10"}`}
          >
            <span
              aria-hidden="true"
              className="block h-12 w-full rounded bg-[#3c4043] bg-cover bg-center"
              style={"image" in e ? { backgroundImage: `url(${e.image})` } : undefined}
            >
              {"image" in e ? null : (
                <span className="grid h-full place-items-center">
                  {e.id === "none" ? "Off" : "Blur"}
                </span>
              )}
            </span>
            {e.label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs text-[#9aa0a6]">
        Effects run on your device. Your camera image is not sent anywhere extra.
      </p>
      <label className="mt-4 flex items-center gap-2">
        <input
          type="checkbox"
          checked={props.remember}
          onChange={(ev) => props.onRemember(ev.target.checked)}
          className="size-4"
        />
        Use this background in every call on this device
      </label>
    </div>
  );
}

export type { RemoteParticipant };
