"use client";
import {
  ConnectionQuality,
  DisconnectReason,
  Room,
  RoomEvent,
  Track,
  type LocalAudioTrack,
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
  parseServerMessage,
  timeLeft,
  type CallMessage,
} from "./layout";
import { BoardStage } from "./board-stage";
import {
  captionSupport,
  installCaptions,
  mergeCaption,
  startCaptions,
  transcriptText,
  type CaptionLine,
  type CaptionSupport,
} from "./captions";
import {
  captureTab,
  recordingFileName,
  recordingSupported,
  saveFile,
  startRecorder,
  type Recorder,
} from "./recorder";
import { ShareStage } from "./share-stage";
import {
  currentPresenter,
  permissionAllows,
  permissionAllowsShare,
  screenShareSupported,
} from "./share";
import type { JoinChoices } from "./prejoin";

const PANEL_TITLES = {
  none: "",
  chat: "Meeting chat",
  people: "People",
  effects: "Backgrounds and effects",
  rooms: "Breakout rooms",
} as const;
type PanelId = keyof typeof PANEL_TITLES;

export type Permissions = {
  chat: boolean;
  unmute: boolean;
  camera: boolean;
  share: "everyone" | "host";
};

/** What /enter returns once someone is let in (one media room: the main call or a breakout). */
export type Admitted = {
  url: string;
  token: string;
  attendeeId: string;
  isHost: boolean;
  role: string;
  permissions: Permissions;
  breakout: { room: number | null; count: number; endsAt: string | null };
  recording: { by: string } | null;
};

const isModRole = (role: string | undefined) => role === "host" || role === "cohost";
const NOISE_KEY = "connect.noiseSuppression";
function savedNoise(): boolean {
  try {
    return localStorage.getItem(NOISE_KEY) !== "off";
  } catch {
    return true;
  }
}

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
  admitted: Admitted;
  choices: JoinChoices;
  /** Shown once on arrival, for example after breakout rooms close. */
  arrival?: string | null;
  tip?: { id: string; title: string; body: string } | null;
  onLeave: (reason: LeaveReason) => void;
  /** Reconnect to another room of this meeting (breakout rooms, HOST-06). */
  onMove: (choices: JoinChoices, arrival: string | null) => void;
}) {
  const [noise, setNoise] = useState(savedNoise);
  const room = useMemo(
    () =>
      new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: { resolution: { width: 1280, height: 720 } },
        audioCaptureDefaults: { echoCancellation: true, noiseSuppression: savedNoise() },
      }),
    [],
  );
  const isHost = props.admitted.isHost;
  const breakout = props.admitted.breakout;
  const inBreakout = breakout.room !== null;
  const [role, setRole] = useState(props.admitted.role);
  const isMod = isModRole(role);
  const [perms, setPerms] = useState<Permissions>(props.admitted.permissions);
  const permsRef = useRef(perms);
  useEffect(() => {
    permsRef.current = perms;
  }, [perms]);
  const [hostMessage, setHostMessage] = useState<{ from: string; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Recording (REC-01, REC-03): who is recording, and our own recorder if it is us.
  const [recording, setRecording] = useState(props.admitted.recording);
  const [recordNotice, setRecordNotice] = useState<string | null>(
    props.admitted.recording ? props.admitted.recording.by : null,
  );
  const recorderRef = useRef<Recorder | null>(null);
  const recordStartRef = useRef<Date | null>(null);
  const [recordingMine, setRecordingMine] = useState(false);
  const [recBusy, setRecBusy] = useState(false);
  // Captions (REC-04): mine on or off, who else wants them, lines on screen, transcript.
  const [ccOn, setCcOn] = useState(false);
  const ccRef = useRef(false);
  const [ccWanted, setCcWanted] = useState<Set<string>>(new Set());
  const [captions, setCaptions] = useState<CaptionLine[]>([]);
  const [ccSupport, setCcSupport] = useState<CaptionSupport | null>(null);
  const transcriptRef = useRef<{ who: string; text: string; at: number }[]>([]);
  const lang = typeof navigator !== "undefined" ? navigator.language || "en-US" : "en-US";
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [panel, setPanel] = useState<PanelId>("none");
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
  const [notice, setNotice] = useState<string | null>(
    () => props.arrival ?? (breakout.room ? `You are in Room ${breakout.room}.` : null),
  );
  const [layout, setLayout] = useState<"gallery" | "speaker">("gallery");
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
  const onMove = props.onMove;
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
        if (ccRef.current) void sendMessage(room, { t: "cc", on: true });
        // The host tells newcomers that the whiteboard is open.
        if (isHost && boardRef.current) void sendMessage(room, { t: "board", open: true });
      })
      .on(RoomEvent.ParticipantDisconnected, (p) => {
        setCcWanted((w) => {
          if (!w.has(p.identity)) return w;
          const next = new Set(w);
          next.delete(p.identity);
          return next;
        });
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
        if (p.isLocal) {
          // LiveKit stops tracks the new permissions no longer allow; turn them off here too.
          if (!permissionAllowsShare(p.permissions) && p.isScreenShareEnabled) {
            void room.localParticipant.setScreenShareEnabled(false).then(update);
            setNotice("The host turned off screen sharing for participants.");
          }
          if (!permissionAllows(p.permissions, "microphone") && p.isMicrophoneEnabled) {
            void room.localParticipant.setMicrophoneEnabled(false).then(update);
            setNotice("The host muted everyone and turned off unmuting.");
          }
          if (!permissionAllows(p.permissions, "camera") && p.isCameraEnabled) {
            void room.localParticipant.setCameraEnabled(false).then(update);
            setNotice("The host turned off video for participants.");
          }
        }
        update();
      })
      .on(RoomEvent.ParticipantAttributesChanged, (_changed, p) => {
        if (p.isLocal) setRole(p.attributes.role ?? "participant");
        update();
      })
      .on(RoomEvent.TrackSubscribed, update)
      .on(RoomEvent.TrackUnsubscribed, update)
      .on(RoomEvent.TrackMuted, (pub, p) => {
        // The host stopped this person's share or video (the server mutes it; we then end it).
        if (p.isLocal && pub.source === Track.Source.ScreenShare) {
          void room.localParticipant.setScreenShareEnabled(false).then(update);
          setNotice("The host stopped your screen share.");
        }
        if (p.isLocal && pub.source === Track.Source.Camera) {
          void room.localParticipant.setCameraEnabled(false).then(update);
          setNotice("The host turned off your video.");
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
        if (!participant) {
          // No sender: the message came from Connect's server, not from someone in the call.
          const sm = parseServerMessage(payload);
          if (!sm) return;
          if (sm.t === "perm") {
            setPerms({ chat: sm.chat, unmute: sm.unmute, camera: sm.camera, share: sm.share });
          } else if (sm.t === "notice") {
            setHostMessage({ from: sm.from, text: sm.text });
            setAnnounce(`Message from ${sm.from} to all rooms: ${sm.text}`);
          } else if (sm.t === "rec") {
            setRecording(sm.on ? { by: sm.by } : null);
            if (sm.on && !recorderRef.current) setRecordNotice(sm.by);
            if (!sm.on) {
              setRecordNotice(null);
              setAnnounce("Recording stopped");
              // Another host stopped our recording: save what we have.
              if (recorderRef.current) void finishRecording(false);
            } else setAnnounce(`${sm.by} started recording`);
          } else if (sm.t === "you") {
            setNotice(
              sm.action === "cohost"
                ? "You are now a co-host. You can use host controls."
                : "The host is letting you talk. Unmute when you are ready.",
            );
          } else if (sm.t === "move") {
            const lp = room.localParticipant;
            onMove(
              { ...props.choices, micOn: lp.isMicrophoneEnabled, camOn: lp.isCameraEnabled },
              sm.closed ? "Breakout rooms have closed. You are back in the main room." : null,
            );
          }
          return;
        }
        const msg = parseCallMessage(payload);
        if (!msg) return;
        if (msg.t === "board") {
          // Only the host or a co-host opens or closes the board for everyone. The role comes
          // from server-signed attributes, so a participant cannot pretend to be the host.
          if (!isModRole(participant.attributes.role)) return;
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
        } else if (msg.t === "cc") {
          setCcWanted((w) => {
            const next = new Set(w);
            if (msg.on) next.add(participant.identity);
            else next.delete(participant.identity);
            return next;
          });
        } else if (msg.t === "cap") {
          addCaption(participant.name ?? "Someone", msg.id, msg.text, msg.final);
        } else if (msg.t === "chat") {
          // With chat turned off, only hosts and co-hosts can be read (others' apps hide the
          // box; this ignores anyone who sends anyway).
          if (!permsRef.current.chat && !isModRole(participant.attributes.role)) return;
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
        await room.connect(props.admitted.url, props.admitted.token);
        // Start with only what this person may send (HOST-05).
        const lp = room.localParticipant;
        await Promise.all([
          lp
            .setMicrophoneEnabled(
              props.choices.micOn && permissionAllows(lp.permissions, "microphone"),
              { deviceId: props.choices.micId },
            )
            .catch(() => undefined),
          lp
            .setCameraEnabled(props.choices.camOn && permissionAllows(lp.permissions, "camera"), {
              deviceId: props.choices.camId,
            })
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
    // Closing the page while recording: tell the server so the notice goes away.
    const onHide = () => {
      if (recorderRef.current) {
        void fetch(`/api/meetings/${props.code}/recording`, {
          method: "POST",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "stop" }),
        });
      }
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      alive = false;
      window.removeEventListener("pagehide", onHide);
      // Leaving this room (breakout move or leaving): save the recording first.
      if (recorderRef.current) void finishRecording(true);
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

  // The breakout timer counts down once a second.
  useEffect(() => {
    if (!breakout.endsAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [breakout.endsAt]);

  // Hosts and co-hosts see who is waiting in the lobby (polled every 3 seconds).
  useEffect(() => {
    if (!isMod) return;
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
  }, [isMod, props.code]);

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

  async function post(path: "lobby" | "moderate" | "breakouts", body: object) {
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
      setNotice("Only hosts can share their screen in this meeting.");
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

  function addCaption(who: string, id: string, text: string, final: boolean) {
    const at = Date.now();
    setCaptions((lines) => mergeCaption(lines, { id, who, text, final, at }, at));
    if (final && recorderRef.current) transcriptRef.current.push({ who, text, at });
  }

  // Caption my own speech while anyone in the room (me included) wants captions.
  const wantCaptions = ccOn || ccWanted.size > 0;
  useEffect(() => {
    if (!wantCaptions || !micOn || ccSupport !== "available") return;
    const stop = startCaptions(lang, (id, text, final) => {
      addCaption("You", id, text, final);
      void sendMessage(room, { t: "cap", id, text, final });
    });
    return stop;
  }, [wantCaptions, micOn, ccSupport, lang, room]);

  useEffect(() => {
    if (wantCaptions && ccSupport === null) void captionSupport(lang).then(setCcSupport);
  }, [wantCaptions, ccSupport, lang]);

  async function toggleCaptions() {
    const on = !ccOn;
    setCcOn(on);
    ccRef.current = on;
    void sendMessage(room, { t: "cc", on });
    if (!on) {
      setCaptions([]);
      return;
    }
    let support = ccSupport ?? (await captionSupport(lang));
    if (support === "downloadable") {
      setNotice("Downloading captions for your browser. This happens once.");
      support = (await installCaptions(lang)) ? "available" : "unavailable";
    }
    setCcSupport(support);
    if (support === "unavailable") {
      setNotice(
        "This browser cannot caption your speech on your device. You will still see captions from others.",
      );
    }
  }

  async function startRecording() {
    if (recBusy || recording) return;
    setRecBusy(true);
    let display: MediaStream;
    try {
      display = await captureTab();
    } catch {
      setRecBusy(false);
      return; // The person closed the picker.
    }
    // Everyone is told before a single frame is recorded.
    const res = await fetch(`/api/meetings/${props.code}/recording`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start" }),
    }).catch(() => null);
    if (!res?.ok) {
      display.getTracks().forEach((t) => t.stop());
      setNotice(
        res?.status === 409
          ? "Someone else is already recording this meeting."
          : "Recording could not start. Please try again.",
      );
      setRecBusy(false);
      return;
    }
    transcriptRef.current = [];
    recordStartRef.current = new Date();
    recorderRef.current = startRecorder(room, display, () => void finishRecording(false));
    setRecordingMine(true);
    setRecording({ by: room.localParticipant.name ?? "You" });
    setRecordNotice(null);
    setRecBusy(false);
  }

  /** Stop our recorder, save the file (and transcript) and clear the notice for everyone. */
  async function finishRecording(leaving: boolean) {
    const recorder = recorderRef.current;
    if (!recorder) return;
    recorderRef.current = null;
    setRecordingMine(false);
    const started = recordStartRef.current ?? new Date();
    const blob = await recorder.stop();
    const ext = recorder.mimeType.includes("mp4") ? "mp4" : "webm";
    saveFile(blob, recordingFileName(props.title, started, ext));
    if (transcriptRef.current.length > 0) {
      saveFile(
        new Blob([transcriptText(props.title, transcriptRef.current)], { type: "text/plain" }),
        recordingFileName(props.title, started, "txt"),
      );
    }
    await fetch(`/api/meetings/${props.code}/recording`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "stop" }),
    }).catch(() => undefined);
    if (!leaving) {
      setRecording(null);
      setNotice("Recording saved to your computer.");
    }
  }

  async function toggleMic() {
    if (!micOn && !permissionAllows(local.permissions, "microphone")) {
      setNotice("The host has turned off unmuting. Raise your hand to ask to talk.");
      return;
    }
    await local.setMicrophoneEnabled(!micOn).catch(() => undefined);
    refresh();
  }
  async function toggleCam() {
    if (!camOn && !permissionAllows(local.permissions, "camera")) {
      setNotice("The host has turned off video for participants.");
      return;
    }
    await local.setCameraEnabled(!camOn).catch(() => undefined);
    refresh();
  }
  async function chooseNoise(on: boolean) {
    setNoise(on);
    try {
      localStorage.setItem(NOISE_KEY, on ? "on" : "off");
    } catch {
      // Private browsing: the choice lasts for this call only.
    }
    const track = local.getTrackPublication(Track.Source.Microphone)?.audioTrack as
      LocalAudioTrack | undefined;
    await track
      ?.restartTrack({
        noiseSuppression: on,
        echoCancellation: true,
        autoGainControl: true,
        deviceId: props.choices.micId,
      })
      .catch(() => setNotice("Your microphone could not be restarted. Please try again."));
  }

  function toggleBoard() {
    const open = !boardOpen;
    setBoardOpen(open);
    if (isMod) void sendMessage(room, { t: "board", open });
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
          {inBreakout ? (
            <p className="mb-2 self-center rounded-md bg-[#2d2f33] px-3 py-1 text-sm">
              <span className="font-semibold">Room {breakout.room}</span>
              {breakout.endsAt ? (
                <span className="text-[#bdc1c6]">, closes in {timeLeft(breakout.endsAt, now)}</span>
              ) : null}
            </p>
          ) : null}
          {recording ? (
            <p
              className="absolute top-2 left-2 z-10 flex items-center gap-2 rounded-md bg-black/70 px-3 py-1 text-sm font-medium"
              data-testid="recording-indicator"
            >
              <span aria-hidden="true" className="size-2.5 rounded-full bg-[#ea4335]" />
              Recording
              <span className="sr-only">: {recording.by} is recording this meeting</span>
            </p>
          ) : null}
          {recordNotice ? (
            <div
              role="alertdialog"
              aria-labelledby="rec-notice-title"
              className="absolute top-12 left-1/2 z-20 w-full max-w-md -translate-x-1/2 rounded-lg border border-[#44474c] bg-[#2d2f33] p-4 shadow-lg"
            >
              <h2 id="rec-notice-title" className="font-semibold">
                This meeting is being recorded
              </h2>
              <p className="mt-1 text-sm text-[#dadce0]">
                {recordNotice} is recording. The recording includes everyone&apos;s video, sound and
                shared screens. If you do not want to be recorded, you can leave.
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void room.disconnect()}
                  className="rounded-md px-3 py-1.5 text-sm font-medium text-[#8ab4f8]"
                >
                  Leave meeting
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setRecordNotice(null)}
                  className="rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-white"
                >
                  OK
                </button>
              </div>
            </div>
          ) : null}
          {hostMessage ? (
            <div
              role="alert"
              className="absolute top-12 left-1/2 z-10 flex max-w-lg -translate-x-1/2 items-start gap-3 rounded-lg border border-[#44474c] bg-[#2d2f33] px-4 py-3 shadow-lg"
            >
              <p className="text-sm">
                <span className="font-semibold">Message from {hostMessage.from}</span>
                <span className="block text-[#dadce0]">{hostMessage.text}</span>
              </p>
              <button
                type="button"
                onClick={() => setHostMessage(null)}
                className="rounded-md bg-accent px-3 py-1 text-sm font-medium text-white"
              >
                OK
              </button>
            </div>
          ) : null}
          {isMod && waiting.length > 0 && panel !== "people" ? (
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
                  isHost={isMod}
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
          {ccOn && captions.length > 0 ? (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-3 z-10 mx-auto w-fit max-w-3xl space-y-0.5 rounded-md bg-black/75 px-4 py-2 text-lg leading-snug"
              aria-label="Captions"
              role="region"
            >
              {captions.map((c) => (
                <p key={c.id}>
                  <span className="font-semibold text-[#bdc1c6]">{c.who}: </span>
                  {c.text}
                </p>
              ))}
            </div>
          ) : null}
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
              <ChatPanel lines={chat} onSend={sendChat} canSend={perms.chat || isMod} />
            ) : panel === "rooms" && isMod ? (
              <BreakoutPanel
                code={props.code}
                myRoom={breakout.room}
                onAction={(body) => post("breakouts", body)}
              />
            ) : panel === "effects" ? (
              <EffectsPanel
                effect={effect}
                remember={rememberEffect}
                error={effectError}
                cameraOn={camOn}
                noise={noise}
                onNoise={(on) => void chooseNoise(on)}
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
                isHost={isHost}
                isMod={isMod}
                waiting={waiting}
                locked={locked}
                perms={perms}
                onDecide={decide}
                onModerate={async (body) => {
                  if (body.action === "lock" || body.action === "unlock")
                    setLocked(body.action === "lock");
                  // Show the new setting at once; the server confirms it to everyone.
                  const [key, value] = body.action.split("_");
                  if (key === "share") setPerms((p) => ({ ...p, share: value as "host" }));
                  else if ((key === "chat" || key === "unmute" || key === "camera") && value)
                    setPerms((p) => ({ ...p, [key]: value === "on" }));
                  await post("moderate", body);
                  refresh();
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
        <p className="hidden w-56 shrink-0 truncate text-sm 2xl:block">{props.title}</p>
        <div className="flex min-w-0 flex-1 items-center sm:justify-center">
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto sm:gap-1.5">
            <ToolButton
              icon={micOn ? "mic" : "micOff"}
              label={micOn ? "Mute" : "Unmute"}
              warn={!micOn}
              pressed={!micOn}
              onClick={() => void toggleMic()}
            />
            <ToolButton
              icon={camOn ? "cam" : "camOff"}
              label={camOn ? "Stop video" : "Start video"}
              warn={!camOn}
              pressed={!camOn}
              onClick={() => void toggleCam()}
            />
            <ToolButton
              icon="hand"
              label={hands.has(local.identity) ? "Lower hand" : "Raise hand"}
              pressed={hands.has(local.identity)}
              onClick={() => void toggleHand()}
            />
            <ToolButton
              icon="cc"
              label="Captions"
              pressed={ccOn}
              onClick={() => void toggleCaptions()}
            />
            {isMod && typeof window !== "undefined" && recordingSupported(navigator) ? (
              <ToolButton
                icon="rec"
                label={recordingMine ? "Stop recording" : "Record"}
                pressed={recordingMine}
                warn={recordingMine}
                onClick={() => void (recordingMine ? finishRecording(false) : startRecording())}
              />
            ) : null}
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
            {/* The meeting whiteboard belongs to the main room. */}
            {!inBreakout ? (
              <ToolButton
                icon="board"
                label="Whiteboard"
                pressed={boardOpen}
                onClick={toggleBoard}
              />
            ) : null}
            {isMod ? (
              <ToolButton
                icon="rooms"
                label="Rooms"
                pressed={panel === "rooms"}
                onClick={() => setPanel((p) => (p === "rooms" ? "none" : "rooms"))}
              />
            ) : null}
          </div>
          {/* Leave stays in view even when the other controls scroll on small phones. */}
          <button
            type="button"
            onClick={() => {
              void room.disconnect();
            }}
            className="ml-1 flex min-w-14 shrink-0 flex-col items-center gap-0.5 rounded-md bg-[#d93025] px-3 py-1.5 text-xs text-white hover:bg-[#b3261e]"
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
            badge={isMod ? waiting.length : 0}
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
      className={`relative flex min-w-10 shrink-0 flex-col items-center gap-0.5 rounded-md whitespace-nowrap px-1.5 py-1.5 text-xs sm:min-w-16 sm:px-2 hover:bg-white/10 ${base} ${state}`}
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
  canSend,
}: {
  lines: ChatLine[];
  onSend: (text: string) => Promise<void>;
  canSend: boolean;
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
      {!canSend ? (
        <p className="p-3 text-sm text-[#bdc1c6]">The host has turned off chat for participants.</p>
      ) : null}
      <form
        hidden={!canSend}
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

type ModerateBody = { action: string; identity?: string; trackSid?: string };

const PERMISSION_BOXES = [
  { key: "chat", label: "Send chat messages", on: "chat_on", off: "chat_off" },
  { key: "unmute", label: "Unmute themselves", on: "unmute_on", off: "unmute_off" },
  { key: "camera", label: "Turn on their video", on: "camera_on", off: "camera_off" },
  { key: "share", label: "Share their screen", on: "share_everyone", off: "share_host" },
] as const;

function PeoplePanel(props: {
  everyone: Participant[];
  localId: string;
  hands: Set<string>;
  isHost: boolean;
  isMod: boolean;
  waiting: Waiting[];
  locked: boolean;
  perms: Permissions;
  onDecide: (id: string, admit: boolean) => void;
  onModerate: (body: ModerateBody) => Promise<void>;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const roleOf = (p: Participant) => p.attributes.role;
  const allowed = (key: (typeof PERMISSION_BOXES)[number]["key"]) =>
    key === "share" ? props.perms.share === "everyone" : props.perms[key];
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 text-sm">
      {props.isMod ? (
        <div className="mb-2 flex flex-wrap gap-2">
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
          {props.isHost ? (
            <button
              type="button"
              onClick={() => void props.onModerate({ action: "end" })}
              className="rounded-md border border-[#5c2b29] bg-[#2d2f33] px-3 py-1.5 text-[#f28b82]"
            >
              End meeting for everyone
            </button>
          ) : null}
          <fieldset className="mt-2 w-full">
            <legend className="mb-1 text-xs font-semibold tracking-wide text-[#9aa0a6] uppercase">
              Let participants
            </legend>
            {PERMISSION_BOXES.map((box) => (
              <label key={box.key} className="flex items-center gap-2 py-0.5">
                <input
                  type="checkbox"
                  checked={allowed(box.key)}
                  onChange={(e) =>
                    void props.onModerate({ action: e.target.checked ? box.on : box.off })
                  }
                  className="size-4"
                />
                {box.label}
              </label>
            ))}
          </fieldset>
        </div>
      ) : null}
      {props.isMod ? (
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
                      r === "host"
                        ? "Host"
                        : r === "cohost"
                          ? "Co-host"
                          : r === "guest"
                            ? "Guest"
                            : "",
                      props.hands.has(p.identity) ? "Hand raised" : "",
                      isMuted ? "Muted" : "",
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </span>
                {canManage ? (
                  <button
                    type="button"
                    aria-expanded={open === p.identity}
                    onClick={() => setOpen((o) => (o === p.identity ? null : p.identity))}
                    className="grid size-8 place-items-center rounded-md text-[#bdc1c6] hover:bg-white/10"
                  >
                    <CallIcon name="more" size={18} />
                    <span className="sr-only">More options for {p.name}</span>
                  </button>
                ) : null}
              </div>
              {canManage && open === p.identity ? (
                <div className="mt-1 ml-10 flex flex-wrap gap-x-3 gap-y-1">
                  {mic && !mic.isMuted ? (
                    <button
                      type="button"
                      onClick={() => act("mute", mic.trackSid)}
                      className="py-1 text-[#8ab4f8]"
                    >
                      Mute
                    </button>
                  ) : null}
                  {cam && !cam.isMuted ? (
                    <button
                      type="button"
                      onClick={() => act("stop_video", cam.trackSid)}
                      className="py-1 text-[#8ab4f8]"
                    >
                      Stop video
                    </button>
                  ) : null}
                  {!props.perms.unmute && r !== "cohost" ? (
                    <button
                      type="button"
                      onClick={() => act(mayTalk ? "revoke_talk" : "allow_talk")}
                      className="py-1 text-[#8ab4f8]"
                    >
                      {mayTalk ? "Stop letting talk" : "Allow to talk"}
                    </button>
                  ) : null}
                  {props.isHost && r !== "guest" ? (
                    <button
                      type="button"
                      onClick={() => act(r === "cohost" ? "uncohost" : "cohost")}
                      className="py-1 text-[#8ab4f8]"
                    >
                      {r === "cohost" ? "Remove co-host" : "Make co-host"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => act("remove")}
                    className="py-1 text-[#f28b82]"
                  >
                    Remove from meeting
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type BreakoutStatus = {
  count: number;
  endsAt: string | null;
  people: { id: string; name: string; role: string; room: number | null }[];
};

/** Breakout rooms for hosts and co-hosts (HOST-06): open, move people, message, close. */
function BreakoutPanel(props: {
  code: string;
  myRoom: number | null;
  onAction: (body: object) => Promise<void>;
}) {
  const [status, setStatus] = useState<BreakoutStatus | null>(null);
  const [count, setCount] = useState(2);
  const [assign, setAssign] = useState<"auto" | "manual">("auto");
  const [timed, setTimed] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [tick, bump] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    let stop = false;
    async function poll() {
      const res = await fetch(`/api/meetings/${props.code}/breakouts`, {
        cache: "no-store",
      }).catch(() => null);
      if (res?.ok && !stop) setStatus((await res.json()) as BreakoutStatus);
      setNow(Date.now());
    }
    void poll();
    const timer = setInterval(poll, 3000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [props.code, tick]);

  async function run(body: object) {
    setBusy(true);
    await props.onAction(body);
    setBusy(false);
    bump();
  }

  if (!status) return <p className="px-4 text-sm text-[#bdc1c6]">Loading...</p>;
  const participants = status.people.filter((p) => !isModRole(p.role));
  const field = "h-9 rounded-md border border-[#44474c] bg-[#1b1c1f] px-2 text-sm text-white";

  if (status.count === 0) {
    return (
      <form
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          void run({ action: "open", count, assign, minutes: timed ? minutes : null });
        }}
      >
        <p className="text-[#bdc1c6]">
          Split the call into smaller rooms. Each room has its own video, sound and chat. The
          whiteboard stays in the main room.
        </p>
        <label className="flex items-center gap-2">
          Number of rooms
          <input
            type="number"
            min={1}
            max={50}
            value={count}
            onChange={(e) => setCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
            className={`${field} w-20`}
          />
        </label>
        <p className="text-xs text-[#9aa0a6]">
          {participants.length} {participants.length === 1 ? "participant" : "participants"}, about{" "}
          {Math.ceil(participants.length / count)} per room.
        </p>
        <fieldset>
          <legend className="mb-1 font-medium">Who goes where</legend>
          <label className="flex items-center gap-2 py-0.5">
            <input
              type="radio"
              name="assign"
              checked={assign === "auto"}
              onChange={() => setAssign("auto")}
              className="size-4"
            />
            Assign everyone automatically
          </label>
          <label className="flex items-center gap-2 py-0.5">
            <input
              type="radio"
              name="assign"
              checked={assign === "manual"}
              onChange={() => setAssign("manual")}
              className="size-4"
            />
            I will move people myself
          </label>
        </fieldset>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={timed}
              onChange={(e) => setTimed(e.target.checked)}
              className="size-4"
            />
            Close rooms after
          </label>
          <label className="sr-only" htmlFor="breakout-minutes">
            Minutes
          </label>
          <input
            id="breakout-minutes"
            type="number"
            min={1}
            max={240}
            value={minutes}
            disabled={!timed}
            onChange={(e) => setMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 1)))}
            className={`${field} w-20 disabled:opacity-50`}
          />
          minutes
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-accent px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          Open rooms
        </button>
      </form>
    );
  }

  const rooms = [null, ...Array.from({ length: status.count }, (_, i) => i + 1)];
  const left = timeLeft(status.endsAt, now);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 text-sm">
      <p className="text-[#bdc1c6]">
        {status.count} {status.count === 1 ? "room is" : "rooms are"} open
        {left ? `, closing in ${left}` : ""}.
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!message.trim()) return;
          void run({ action: "broadcast", text: message.trim() });
          setMessage("");
        }}
      >
        <label htmlFor="breakout-message" className="sr-only">
          Message to all rooms
        </label>
        <input
          id="breakout-message"
          value={message}
          maxLength={300}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Message to all rooms"
          className={`${field} min-w-0 flex-1`}
        />
        <button type="submit" className="rounded-md border border-[#44474c] bg-[#2d2f33] px-3">
          Send
        </button>
      </form>
      {rooms.map((n) => {
        const here = status.people.filter((p) => p.room === n);
        const label = n ? `Room ${n}` : "Main room";
        return (
          <section key={n ?? 0} className="mt-4" aria-label={label}>
            <div className="flex items-center gap-2">
              <h3 className="flex-1 text-xs font-semibold tracking-wide text-[#9aa0a6] uppercase">
                {label} ({here.length})
              </h3>
              {props.myRoom === n ? (
                <span className="text-xs text-[#9aa0a6]">You are here</span>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run({ action: "join", to: n })}
                  className="text-[#8ab4f8]"
                >
                  Join<span className="sr-only"> {label}</span>
                </button>
              )}
            </div>
            {here.length === 0 ? <p className="py-1 text-[#9aa0a6]">Nobody yet.</p> : null}
            <ul>
              {here.map((p) => (
                <li key={p.id} className="flex items-center gap-2 py-1">
                  <span className="min-w-0 flex-1 truncate">
                    {p.name}
                    {isModRole(p.role) ? (
                      <span className="text-xs text-[#9aa0a6]">
                        {" "}
                        ({p.role === "host" ? "Host" : "Co-host"})
                      </span>
                    ) : null}
                  </span>
                  {!isModRole(p.role) ? (
                    <>
                      <label className="sr-only" htmlFor={`move-${p.id}`}>
                        Move {p.name} to
                      </label>
                      <select
                        id={`move-${p.id}`}
                        value={p.room ?? 0}
                        disabled={busy}
                        onChange={(e) => {
                          const to = Number(e.target.value);
                          void run({ action: "move", identity: p.id, to: to || null });
                        }}
                        className={field}
                      >
                        {rooms.map((r) => (
                          <option key={r ?? 0} value={r ?? 0}>
                            {r ? `Room ${r}` : "Main room"}
                          </option>
                        ))}
                      </select>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <button
        type="button"
        disabled={busy}
        onClick={() => void run({ action: "close" })}
        className="mt-5 rounded-md border border-[#5c2b29] bg-[#2d2f33] px-3 py-1.5 text-[#f28b82]"
      >
        Close all rooms
      </button>
    </div>
  );
}

function EffectsPanel(props: {
  effect: EffectId;
  remember: boolean;
  error: string | null;
  cameraOn: boolean;
  noise: boolean;
  onNoise: (on: boolean) => void;
  onChoose: (id: EffectId) => void;
  onRemember: (on: boolean) => void;
}) {
  const noiseBox = (
    <label className="mb-4 flex items-start gap-2">
      <input
        type="checkbox"
        checked={props.noise}
        onChange={(ev) => props.onNoise(ev.target.checked)}
        className="mt-0.5 size-4"
      />
      <span>
        Reduce background noise
        <span className="block text-xs text-[#9aa0a6]">
          Uses your browser&apos;s noise suppression. Turn it off for music.
        </span>
      </span>
    </label>
  );
  if (!effectsSupported()) {
    return (
      <div className="px-4 text-sm text-[#bdc1c6]">
        {noiseBox}
        <p>This browser cannot run background effects. Chrome, Edge and recent Safari can.</p>
      </div>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 text-sm">
      {noiseBox}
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
