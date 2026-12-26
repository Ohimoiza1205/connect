"use client";
import dynamic from "next/dynamic";
import {
  ConnectionError,
  ConnectionErrorReason,
  ConnectionQuality,
  ConnectionState,
  DisconnectReason,
  Room,
  RoomEvent,
  Track,
  type LocalAudioTrack,
  type LocalVideoTrack,
  type Participant,
} from "livekit-client";
import { ConnectionNews } from "./connection-news";
import { useEffect, useEffectEvent, useMemo, useReducer, useRef, useState } from "react";
import { askFeedback } from "@/lib/feedback";
import { firstName } from "@/lib/names";
import { knock } from "@/lib/sound";
import { stayAwake } from "@/lib/stay-awake";
import { reportFailure } from "@/lib/report-problem";
import { rightNow } from "@/lib/right-time";
import type { ActivityTab } from "./activities-panel";
import { AlonePanel } from "./alone-panel";
import { Calling, type Other } from "./calling";
import { ChatPanel, type ChatLine } from "./chat-panel";
import {
  applyEffect,
  cameraWith,
  effectsSupported,
  saveEffect,
  savedEffect,
  watchSlow,
  type EffectId,
} from "./effects";
import { cameraId, sideOf, turnAround } from "./camera";
import { Countdown } from "./countdown";
import { FloatingCall, canFloat, openFloating } from "./floating";
import { PollCard } from "./poll-parts";
import { REACTIONS, ReactionRow, ReactionsShown, type Reaction } from "./reactions";
import { useActivities } from "./use-activities";
import {
  ActivitiesPanel,
  BreakoutPanel,
  CallNotebook,
  EffectsPanel,
  TabletPanel,
  fetchPanels,
} from "./panels";
import { OtherCall } from "./other-call";
import { Gallery, ROOM_FOR } from "./gallery";
import { CallIcon } from "./icons";
import {
  boardIsOpen,
  encodeCallMessage,
  parseCallMessage,
  parseServerMessage,
  timeLeft,
  type CallMessage,
} from "./layout";
import { KeepPlace } from "@/components/app/keep-place";
import { AskingLine } from "./asking-line";
import { HandsLine, myHandText, type Hand } from "./hands-line";
import { watchMutedTalk } from "./muted-talk";
import { Connecting } from "./connecting";
import { PeoplePanel } from "./people-panel";
import { isModRole, type Permissions, type Waiting } from "./roles";
import { bringIntoView, keepOrder } from "./stage-layout";
import { Tile } from "./tile";
import { MenuItem, ToolButton, ToolMenu } from "./toolbar";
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
import { LessonKeeper, lessonSupported, type Mine } from "./lesson-keeper";
import { KeptLabel, KeptNotice, type Kept } from "./lesson-parts";
import { CAPTION_LANGUAGES, canTranslate, languageName, shortLang, translator } from "./translate";
import { ShareStage } from "./share-stage";
import {
  currentPresenter,
  permissionAllows,
  permissionAllowsShare,
  screenShareSupported,
} from "./share";
import type { BoardCopy } from "@/components/board/export";
import { BackInCall } from "./back-button";
import type { JoinChoices } from "./prejoin";

// Only in a practice call.
const PracticeBar = dynamic(() => import("./practice-bar").then((m) => m.PracticeBar));

const PANEL_TITLES = {
  none: "",
  chat: "Meeting chat",
  people: "People",
  effects: "Background and sound",
  rooms: "Breakout rooms",
  notes: "Notes",
  activities: "Polls and questions",
  tablet: "Write on a tablet",
} as const;
type PanelId = keyof typeof PANEL_TITLES;

/** What /enter returns once someone is let in (one media room: the main call or a breakout). */
export type Admitted = {
  url: string;
  token: string;
  attendeeId: string;
  isHost: boolean;
  role: string;
  permissions: Permissions;
  breakout: { room: number | null; count: number; endsAt: string | null };
  recording: (Kept & { mine?: Mine | null }) | null;
  /** Signed in and 18 or over. */
  adult: boolean;
};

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

const localCamera = (room: Room) =>
  room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack as
    LocalVideoTrack | undefined;

/** Something that is said again after a break in the connection, or not worth saying twice. */
const say = (room: Room, m: CallMessage) => void sendMessage(room, m).catch(() => undefined);

const WEAK = "Your connection is weak.";

/** Above this many people nobody asks "can you hear me?", and the answers would be a crowd. */
const MOST_TO_ANSWER = 12;

const MUTED_TALK = "You are muted. Nobody hears you.";

export type LeaveReason = "left" | "removed" | "ended" | "elsewhere" | "error" | "unreached";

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
  /** A call to one person: they are being rung, so there is no link to send. */
  direct: { meetingId: string; other: Other; caller: boolean } | null;
  /** How many people the host invited. */
  invited: number;
  /** The class this meeting belongs to, by name. */
  className: string | null;
  signedIn: boolean;
  /** A practice call: nobody else can come, and a line says what to try (D-095). */
  practice: boolean;
  /** Kept outside, so going to a breakout room and back does not lose what was written. */
  chat: ChatLine[];
  setChat: React.Dispatch<React.SetStateAction<ChatLine[]>>;
  /** Keeping the lesson goes on while its teacher changes rooms or comes back (D-096). */
  keeper: React.RefObject<LessonKeeper | null>;
  /** `again` when the connection went: how they were in the call, to go back in like that. */
  onLeave: (reason: LeaveReason, again?: JoinChoices) => void;
  onBoardLeft: (board: BoardCopy | null) => void;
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
        // It would already leave when the browser asks "Leave this page?", also for who stays.
        disconnectOnPageLeave: false,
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
  const [now, setNow] = useState(rightNow);
  // Recording (REC-01, REC-03): who is recording, and our own recorder if it is us.
  const [recording, setRecording] = useState<Kept | null>(props.admitted.recording);
  const [recordNotice, setRecordNotice] = useState(
    // Whoever keeps the lesson, or has said yes to it, knows about it.
    props.admitted.recording !== null && !props.admitted.recording.voiceId,
  );
  const keeper = props.keeper;
  const [keepingMine, setKeepingMine] = useState(Boolean(props.admitted.recording?.mine));
  const recorderRef = useRef<Recorder | null>(null);
  const recordStartRef = useRef<Date | null>(null);
  const [recordingMine, setRecordingMine] = useState(false);
  const [recBusy, setRecBusy] = useState(false);
  const startingLesson = useRef(false);
  /** The replay that was just finished, to go and look at it. */
  const [lessonDone, setLessonDone] = useState<string | null>(null);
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
  const { chat, setChat } = props;
  const [unread, setUnread] = useState(0);
  /** Counts changes to the meeting's notes made by others here. */
  const [notesVersion, setNotesVersion] = useState(0);
  const [newNotes, setNewNotes] = useState(false);
  // In the order they went up: a Set keeps the order in which things were added.
  const [hands, setHands] = useState<Set<string>>(new Set());
  const [roomHands, setRoomHands] = useState<Hand[]>([]);
  /** Whether our server passed our hand in a breakout room on to the hosts. */
  const [handTold, setHandTold] = useState<boolean | null>(null);
  const [roomsOpen, setRoomsOpen] = useState(breakout.count > 0);
  /** True while this person turns something off here, which looks the same as the host doing it. */
  const own = useRef({ mic: false, cam: false });
  const [banner, setBanner] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [locked, setLocked] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [boardOpen, setBoardOpen] = useState(false);
  // What the board's own answer says; asked for each time it opens.
  const [everyoneDraws, setEveryoneDraws] = useState(true);
  const [notice, setNotice] = useState<string | null>(
    () => props.arrival ?? (breakout.room ? `You are in Room ${breakout.room}.` : null),
  );
  /** Someone drew attention to the chat while it was closed: their words, for a moment. */
  const [said, setSaid] = useState<{ from: string; text: string } | null>(null);
  const [drawing, setDrawing] = useState(false);
  // Polls, questions and the countdown (D-083).
  const [actTab, setActTab] = useState<ActivityTab>("polls");
  const [closedPoll, setClosedPoll] = useState("");
  const [askedPolls, setAskedPolls] = useState<ReadonlySet<string>>(new Set());
  const [newQuestions, setNewQuestions] = useState(false);
  const activities = useActivities(
    props.code,
    props.direct === null,
    panel === "activities" && actTab !== "timer",
  );
  const [reactions, setReactions] = useState<Reaction[]>([]);
  /** Shown large: by a host for everyone, or by this person for themselves. */
  const [spot, setSpot] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const spotRef = useRef<string | null>(null);
  useEffect(() => {
    spotRef.current = spot;
  }, [spot]);
  const picked = useRef(new Set<string>());
  /** The language captions are translated into, or "" for as they were said. */
  const [ccLang, setCcLang] = useState("");
  const ccLangRef = useRef("");
  const spoken = useRef(new Set<string>());
  const [small, setSmall] = useState<Window | null>(null);
  const [layout, setLayout] = useState<"gallery" | "speaker">("gallery");
  // When each person started sharing, so the newest share takes the stage.
  const [shareStarted, setShareStarted] = useState<ReadonlyMap<string, number>>(new Map());
  const [lastSpeaker, setLastSpeaker] = useState<string | null>(null);
  // Places in the gallery: they change only when someone out of view starts to talk.
  const [order, setOrder] = useState<string[]>([]);
  const spokeAt = useRef(new Map<string, number>());
  const [hadCompany, setHadCompany] = useState(false);
  /** The media server has answered. Before that nobody can say who else is here. */
  const [connected, setConnected] = useState(false);
  /** The last one to go did not choose to: their connection was lost. */
  const [cutOff, setCutOff] = useState(false);
  // "Can you hear me?", answered: who played the first thing this person said.
  const [heardBy, setHeardBy] = useState<string[] | null>(null);
  const heardDone = useRef(false);
  const acknowledged = useRef(new Set<string>());
  const markShare = (identity: string) =>
    setShareStarted((m) => new Map(m).set(identity, Date.now()));
  const boardRef = useRef(false);
  useEffect(() => {
    boardRef.current = boardOpen;
  }, [boardOpen]);
  const main = useRef<HTMLElement>(null);
  const aside = useRef<HTMLElement>(null);
  /** Only sound (and shared screens): for a weak connection or little data left. */
  const [soundOnly, setSoundOnly] = useState(props.choices.soundOnly ?? false);
  const soundOnlyRef = useRef(soundOnly);
  /** What opened the panel, to go back to when it closes. */
  const opener = useRef<HTMLElement | null>(null);
  const panelRef = useRef(panel);
  const handRef = useRef(false);
  /** Whether the microphone and camera are on. A call that dropped has forgotten it. */
  const heardAndSeen = useRef({ micOn: false, camOn: false, soundOnly });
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
    let joined = false;
    const news = new ConnectionNews(props.code);
    const early = new Map<string, Uint8Array<ArrayBuffer>[]>();
    const update = () => alive && refresh();
    room
      .on(RoomEvent.ParticipantConnected, (p) => {
        update();
        setHadCompany(true);
        // Someone who comes back from a breakout room starts again here.
        setRoomHands((h) => h.filter((x) => x.id !== p.identity));
        setAnnounce(`${p.name ?? "Someone"} joined`);
        const said = early.get(p.identity) ?? [];
        early.delete(p.identity);
        for (const payload of said) room.emit(RoomEvent.DataReceived, payload, p);
        // Tell newcomers that our hand is up (hands are not stored anywhere).
        if (handRef.current) say(room, { t: "hand", up: true });
        if (ccRef.current) say(room, { t: "cc", on: true });
        // The host tells newcomers that the whiteboard is open.
        if (isHost && boardRef.current) say(room, { t: "board", open: true });
        if (isHost && spotRef.current) say(room, { t: "spot", id: spotRef.current });
      })
      .on(RoomEvent.ParticipantDisconnected, (p, why) => {
        setCutOff(why !== DisconnectReason.CLIENT_INITIATED);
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
        if (soundOnlyRef.current && pub.source === Track.Source.Camera) pub.setSubscribed(false);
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
            own.current.mic = true;
            void room.localParticipant.setMicrophoneEnabled(false).then(update);
            setNotice("The host muted everyone and turned off unmuting.");
          }
          if (!permissionAllows(p.permissions, "camera") && p.isCameraEnabled) {
            own.current.cam = true;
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
        // Unplugged, or taken by another app or a phone call: nobody turned it off.
        const gone = pub.track?.mediaStreamTrack.readyState === "ended";
        if (p.isLocal && pub.source === Track.Source.Camera && !own.current.cam) {
          void room.localParticipant.setCameraEnabled(false).then(update);
          setNotice(gone ? stopped("camera") : "The host turned off your video.");
        }
        if (p.isLocal && pub.source === Track.Source.Microphone && !own.current.mic) {
          setNotice(gone ? stopped("microphone") : "The host muted you.");
        }
        update();
      })
      .on(RoomEvent.TrackUnmuted, update)
      .on(RoomEvent.LocalTrackPublished, update)
      .on(RoomEvent.LocalTrackUnpublished, update)
      .on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        const remote = speakers.find((sp) => !sp.isLocal);
        if (remote) setLastSpeaker(remote.identity);
        for (const sp of speakers) {
          if (sp.isLocal) continue;
          spokeAt.current.set(sp.identity, Date.now());
          acknowledge(sp);
        }
        const talking = speakers.filter((sp) => !sp.isLocal).map((sp) => sp.identity);
        if (talking.length > 0) {
          const inView = (window.innerWidth < 640 ? ROOM_FOR.narrow : ROOM_FOR.wide) - 1;
          setOrder((o) =>
            talking.reduce(
              (list, id) => bringIntoView(list, id, inView, spokeAt.current),
              keepOrder(o, [...room.remoteParticipants.keys()]),
            ),
          );
        }
        update();
      })
      .on(RoomEvent.ConnectionQualityChanged, (q, p) => {
        if (p.isLocal) {
          const weak = q === ConnectionQuality.Poor || q === ConnectionQuality.Lost;
          news.weak(weak);
          setBanner(weak ? WEAK : null);
        }
        update();
      })
      // The first sign of trouble is the signal line; the media follows later or not at all.
      .on(RoomEvent.SignalReconnecting, lost)
      .on(RoomEvent.Reconnecting, lost)
      .on(RoomEvent.Reconnected, () => {
        setBanner(null);
        // Chat goes from person to person, so nobody can send again what came during the gap.
        if (awaySince && Date.now() - awaySince > 3000) {
          chatNote("You were disconnected. Messages sent meanwhile are not shown.");
        }
        awaySince = 0;
        void catchUp();
        update();
      })
      .on(RoomEvent.RoomMetadataChanged, () => {
        const board = boardIsOpen(room.metadata);
        if (!inBreakout && board !== boardKnown) setBoardOpen((boardKnown = board));
      })
      .on(RoomEvent.AudioPlaybackStatusChanged, () => setAudioBlocked(!room.canPlaybackAudio))
      .on(RoomEvent.DataReceived, (payload, participant, _kind, _topic, _encryption, from) => {
        if (!participant && from) {
          // What someone says in their first moment can get here before the news that they came.
          // It must never pass for a message from our server, and it is not lost either.
          const kept = early.get(from) ?? [];
          if (kept.length < 20 && early.size < 100) early.set(from, [...kept, payload]);
          return;
        }
        if (!participant) {
          // No sender: the message came from Connect's server, not from someone in the call.
          const sm = parseServerMessage(payload);
          if (!sm) return;
          if (sm.t === "perm") {
            setPerms({ chat: sm.chat, unmute: sm.unmute, camera: sm.camera, share: sm.share });
          } else if (sm.t === "act") {
            heardOf(sm.what);
          } else if (sm.t === "hand") {
            setRoomHands((h) => {
              const rest = h.filter((x) => x.id !== sm.id);
              if (!sm.up) return rest;
              return h.length > rest.length
                ? h
                : [...h, { id: sm.id, name: sm.name, room: sm.room }];
            });
            if (sm.up) setAnnounce(`${sm.name} raised their hand in Room ${sm.room}`);
          } else if (sm.t === "lower") {
            setHands((h) => new Set([...h].filter((id) => id !== room.localParticipant.identity)));
            say(room, { t: "hand", up: false });
            setNotice("The host saw your hand.");
          } else if (sm.t === "notice") {
            setHostMessage({ from: sm.from, text: sm.text });
            setAnnounce(`Message from ${sm.from} to all rooms: ${sm.text}`);
          } else if (sm.t === "rec") {
            const lesson = sm.kind === "lesson";
            setRecording(sm.on ? { by: sm.by, kind: sm.kind } : null);
            // Not for the one who started it: they are waiting for the answer to that.
            if (sm.on && !recorderRef.current && !startingLesson.current) setRecordNotice(true);
            if (!sm.on) {
              setRecordNotice(false);
              setAnnounce("Recording stopped");
              if (keeper.current) lessonOver();
              // Another host stopped our recording: save what we have.
              if (recorderRef.current) void finishRecording(false);
            } else
              setAnnounce(`${sm.by} ${lesson ? "is keeping this lesson" : "started recording"}`);
          } else if (sm.t === "rec_paused") {
            followPause(sm);
            setAnnounce(`Lesson replay ${sm.paused ? "paused" : "on"}`);
          } else if (sm.t === "you") {
            setNotice(
              sm.action === "cohost"
                ? "You are now a co-host. You can use host controls."
                : sm.action === "allow_draw"
                  ? "You can draw on the whiteboard now."
                  : room.localParticipant.isMicrophoneEnabled
                    ? "The host is letting you talk. Go ahead."
                    : "The host is letting you talk. Unmute when you are ready.",
            );
          } else if (sm.t === "move") {
            move(sm.closed);
          }
          return;
        }
        const msg = parseCallMessage(payload);
        if (!msg) return;
        if (msg.t === "board") {
          // Only the host or a co-host opens or closes the board for everyone. The role comes
          // from server-signed attributes, so a participant cannot pretend to be the host.
          if (!isModRole(participant.attributes.role)) return;
          setBoardOpen((boardKnown = msg.open));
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
        } else if (msg.t === "lower") {
          if (!isModRole(participant.attributes.role) || !handRef.current) return;
          setHands((h) => new Set([...h].filter((id) => id !== room.localParticipant.identity)));
          say(room, { t: "hand", up: false });
        } else if (msg.t === "cc") {
          setCcWanted((w) => {
            const next = new Set(w);
            if (msg.on) next.add(participant.identity);
            else next.delete(participant.identity);
            return next;
          });
        } else if (msg.t === "cap") {
          addCaption(participant.name ?? "Someone", msg.id, msg.text, msg.final, msg.l);
        } else if (msg.t === "react") {
          showReaction(participant.name ?? "Someone", msg.e);
        } else if (msg.t === "spot") {
          if (isModRole(participant.attributes.role)) setSpot(msg.id);
        } else if (msg.t === "pick") {
          if (isModRole(participant.attributes.role)) showPicked(msg.id);
        } else if (msg.t === "notes") {
          setNotesVersion((n) => n + 1);
          if (panelRef.current !== "notes") setNewNotes(true);
        } else if (msg.t === "heard") {
          if (heardDone.current) return;
          const who = participant.name ?? "Someone";
          if (!msg.ok) {
            setNotice(`${who} cannot hear yet: their browser has paused the sound.`);
            return;
          }
          setHeardBy((h) => (h?.includes(who) ? h : [...(h ?? []), who]));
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
          if (panelRef.current !== "chat") {
            setUnread((n) => n + 1);
            setSaid({ from: participant.name ?? "Someone", text: msg.text });
          }
          setAnnounce(`Message from ${participant.name}: ${msg.text}`);
        }
      })
      .on(RoomEvent.Disconnected, (reason) => {
        // Here on another device or in another tab now: that is not leaving.
        if (reason !== DisconnectReason.DUPLICATE_IDENTITY) news.stop();
        if (!alive) return;
        if (reason === DisconnectReason.PARTICIPANT_REMOVED) onLeave("removed");
        else if (reason === DisconnectReason.ROOM_DELETED) onLeave("ended");
        else if (reason === DisconnectReason.CLIENT_INITIATED) onLeave("left");
        // The newest one stays in. Going back by itself would throw that one out again.
        else if (reason === DisconnectReason.DUPLICATE_IDENTITY) onLeave("elsewhere");
        else {
          if (joined) reportFailure("call_dropped");
          if (joined) {
            // With the camera they had turned to, not the one they began with.
            const camId = cameraId(localCamera(room)) ?? props.choices.camId;
            onLeave("error", { ...props.choices, ...heardAndSeen.current, camId });
          } else onLeave("unreached");
        }
      });

    /**
     * What our server and the others said during a gap did not get here, and after a longer one the
     * others have seen us leave. So ask how things stand, and say again what they should know.
     */
    async function catchUp() {
      if (handRef.current) say(room, { t: "hand", up: true });
      if (ccRef.current) say(room, { t: "cc", on: true });
      const board = boardIsOpen(room.metadata);
      if (!inBreakout && board !== boardKnown) setBoardOpen((boardKnown = board));
      activities.refresh();
      const res = await fetch(`/api/meetings/${props.code}/room`, { method: "POST" }).catch(
        () => null,
      );
      if (!alive || !res?.ok) return;
      const is = (await res.json()) as {
        room: number | null;
        permissions: Permissions;
        recording: (Kept & { sinceMs: number }) | null;
      };
      if (!alive) return;
      if (is.room !== breakout.room) return move(is.room === null);
      setPerms(is.permissions);
      if (recorderRef.current) return;
      setRecording((was) => {
        if (is.recording && !was) setRecordNotice(!is.recording.voiceId);
        return is.recording;
      });
      if (is.recording) {
        followPause({ paused: is.recording.paused ?? false, sinceMs: is.recording.sinceMs });
        return;
      }
      setRecordNotice(false);
      if (keeper.current) lessonOver();
    }
    /** Whether the whiteboard was open for everyone, when we last heard. */
    let boardKnown = false;
    function move(closed: boolean) {
      const lp = room.localParticipant;
      onMove(
        {
          ...props.choices,
          micOn: lp.isMicrophoneEnabled,
          camOn: lp.isCameraEnabled,
          soundOnly: soundOnlyRef.current,
          micId: room.getActiveDevice("audioinput") ?? props.choices.micId,
          camId: cameraId(localCamera(room)) ?? props.choices.camId,
        },
        closed ? "Breakout rooms have closed. You are back in the main room." : null,
      );
    }

    let awaySince = 0;
    function lost() {
      if (!alive) return;
      if (!awaySince) news.broke();
      awaySince ||= Date.now();
      setBanner("Connection lost. Reconnecting...");
    }
    // The browser often knows before the call does.
    const onOffline = () => lost();
    const onOnline = () => {
      if (room.state === ConnectionState.Connected) setBanner(null);
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    /** Tell someone, once, that their voice is playing here (or that the browser holds it back). */
    function acknowledge(sp: Participant) {
      if (room.remoteParticipants.size > MOST_TO_ANSWER) return;
      const mic = sp.getTrackPublication(Track.Source.Microphone);
      if (!mic?.isSubscribed) return;
      const ok = room.canPlaybackAudio;
      const key = `${sp.identity}:${ok}`;
      if (acknowledged.current.has(key)) return;
      acknowledged.current.add(key);
      void room.localParticipant
        .publishData(encodeCallMessage({ t: "heard", ok }), {
          reliable: true,
          destinationIdentities: [sp.identity],
        })
        .catch(() => undefined);
    }

    async function start() {
      try {
        news.start();
        await room.connect(props.admitted.url, props.admitted.token);
        joined = true;
        news.connected();
        setConnected(true);
        if (room.remoteParticipants.size > 0) setHadCompany(true);
        if (!inBreakout && boardIsOpen(room.metadata)) setBoardOpen((boardKnown = true));
        // Rooms may have opened or closed while we were on the way in.
        if (breakout.count > 0) void catchUp();
        setAnnounce(inBreakout ? `You are in Room ${breakout.room}` : "You are in the meeting");
        // Messages from the room before stay above this line.
        const where = inBreakout ? `You are in Room ${breakout.room}.` : props.arrival;
        if (where && props.chat.length > 0) chatNote(where);
        // Start with only what this person may send (HOST-05).
        const lp = room.localParticipant;
        const saved = savedEffect(props.code);
        const background = effectsSupported() ? saved.id : "none";
        setEffect(background);
        setRememberEffect(saved.everyCall);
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
              ...cameraWith(background),
            })
            .catch(() => undefined),
        ]);
        setAudioBlocked(!room.canPlaybackAudio);
        update();
      } catch (e) {
        if (!alive) return;
        const why = e instanceof ConnectionError ? e.reason : null;
        // They hung up before the call had started.
        if (why === ConnectionErrorReason.Cancelled) return onLeave("left");
        if (why !== ConnectionErrorReason.LeaveRequest) reportFailure("call_connect");
        onLeave("unreached");
      }
    }
    // A moment later: while developing, React mounts everything twice, and the first of the two
    // must not begin a connection that its own end then cuts off for the second.
    let begun = false;
    const begin = setTimeout(() => {
      begun = true;
      void start();
    }, 0);
    // Closing the page while recording: tell the server so the notice goes away.
    const onHide = (e: PageTransitionEvent) => {
      // The page is going, perhaps only to be loaded again: that is not leaving the meeting, and a
      // lesson goes on when they are back. If they never are, the server ends it.
      if (!e.persisted) alive = false;
      if (recorderRef.current) {
        void fetch(`/api/meetings/${props.code}/recording`, {
          method: "POST",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "stop" }),
        });
      }
      handDown();
      news.stop();
      void room.disconnect();
    };
    // Leaving with a hand up in a breakout room: nobody waits for it any more.
    const handDown = () => {
      if (inBreakout && handRef.current) void roomHand({ up: false });
    };
    // The recording is only in this page until it is stopped, so closing the page asks first.
    const onLeaving = (e: BeforeUnloadEvent) => {
      if (recorderRef.current || keeper.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeaving);
    window.addEventListener("pagehide", onHide);
    return () => {
      alive = false;
      window.removeEventListener("beforeunload", onLeaving);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      // Leaving this room (breakout move or leaving): save the recording first.
      if (recorderRef.current) void finishRecording(true);
      keeper.current?.detach();
      handDown();
      clearTimeout(begin);
      if (begun) void room.disconnect();
    };
    // The room is created once per call; props are fixed for its lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  const heardOf = useEffectEvent((what: "poll" | "question" | "timer") => {
    const open = panel === "activities";
    if (what !== "question") return activities.refresh();
    if (open) activities.refresh();
    if (isMod && !(open && actTab === "questions")) {
      setNewQuestions(true);
      setNotice("There is a new question.");
    }
  });
  function showReaction(who: string, e: number) {
    const id = crypto.randomUUID();
    setReactions((r) => [...r.slice(-5), { id, e, who }]);
    setTimeout(() => setReactions((r) => r.filter((x) => x.id !== id)), 4000);
    setAnnounce(`${who}: ${REACTIONS[e]![1]}`);
  }
  const lastReaction = useRef(0);
  function react(e: number) {
    if (Date.now() - lastReaction.current < 400) return;
    lastReaction.current = Date.now();
    showReaction("You", e);
    say(room, { t: "react", e });
  }
  function showPicked(id: string) {
    const lp = room.localParticipant;
    const name = room.remoteParticipants.get(id)?.name;
    if (id === lp.identity) setNotice("You were picked");
    else if (name) setNotice(`${name} was picked.`);
  }
  /** Everyone has a turn before anyone has a second one. */
  function pickSomeone() {
    const all = [...room.remoteParticipants.values()].filter((p) => !isModRole(p.attributes.role));
    if (all.length === 0) return setNotice("Nobody to pick yet.");
    let left = all.filter((p) => !picked.current.has(p.identity));
    if (left.length === 0) {
      picked.current.clear();
      left = all;
    }
    const one = left[Math.floor(Math.random() * left.length)]!;
    picked.current.add(one.identity);
    showPicked(one.identity);
    say(room, { t: "pick", id: one.identity });
  }
  function spotlight(id: string | null) {
    setSpot(id);
    say(room, { t: "spot", id });
  }
  async function float() {
    if (small) return small.close();
    const opened = await openFloating();
    if (!opened) return setNotice("The small window could not open.");
    opened.addEventListener("pagehide", () => setSmall(null));
    setSmall(opened);
  }
  // The small window goes when the call does.
  useEffect(() => () => small?.close(), [small]);

  // The keyboard follows a panel in and out. On a touch screen no keyboard pops up for it.
  useEffect(() => {
    if (panel === "none") {
      const back = opener.current;
      opener.current = null;
      if (back?.isConnected && back.offsetParent) back.focus();
      return;
    }
    opener.current ??= document.activeElement as HTMLElement | null;
    const input = matchMedia("(pointer: fine)").matches
      ? aside.current?.querySelector<HTMLElement>("#chat-input")
      : null;
    (input ?? aside.current?.querySelector("h2"))?.focus();
  }, [panel]);

  // Someone sends sound or a picture, and it does not get here. The call looks fine to our server,
  // so only this page can tell (D-061). Two looks in a row: a track takes a moment to arrive.
  useEffect(() => {
    let missing = new Set<string>();
    const timer = setInterval(() => {
      const now = new Set<string>();
      if (room.state === ConnectionState.Connected) {
        for (const p of room.remoteParticipants.values()) {
          for (const t of p.trackPublications.values()) {
            // A picture may rest while nobody sees it. Sound never stops: silence is sent too.
            const nothing =
              !t.track || (t.kind === Track.Kind.Audio && t.track.currentBitrate === 0);
            if (t.isDesired && !t.isMuted && nothing) now.add(t.trackSid);
          }
        }
      }
      if ([...now].some((sid) => missing.has(sid))) reportFailure("call_silent");
      missing = now;
    }, 15_000);
    return () => clearInterval(timer);
  }, [room]);

  useEffect(() => {
    soundOnlyRef.current = soundOnly;
    for (const p of room.remoteParticipants.values()) {
      p.getTrackPublication(Track.Source.Camera)?.setSubscribed(!soundOnly);
    }
  }, [soundOnly, room]);

  function onlySound(on: boolean) {
    setSoundOnly(on);
    if (on) setNotice("Videos are off for you. Turn them on again under More.");
  }

  // Talking into a microphone that is off: said, three times in a call at most.
  const micTrack = room.localParticipant.getTrackPublication(Track.Source.Microphone)?.track as
    LocalAudioTrack | undefined;
  const micMuted = !room.localParticipant.isMicrophoneEnabled;
  const told = useRef({ times: 0, at: 0 });
  const talksMuted = useEffectEvent(() => {
    const t = told.current;
    if (!permissionAllows(room.localParticipant.permissions, "microphone")) return;
    if (t.times >= 3 || Date.now() - t.at < 60_000) return;
    told.current = { times: t.times + 1, at: Date.now() };
    setNotice(MUTED_TALK);
  });
  useEffect(() => {
    if (micMuted && micTrack) return watchMutedTalk(micTrack, talksMuted);
  }, [micMuted, micTrack]);
  useEffect(() => {
    if (connected) main.current?.focus({ preventScroll: true });
  }, [connected]);

  // Keep the chosen background on the camera, also after the camera is turned off and on.
  const cameraTrack = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;
  useEffect(() => {
    if (!cameraTrack || !effectsSupported()) return;
    let current = true;
    applyEffect(cameraTrack, effect).catch((e: unknown) => {
      setEffectError("Background effects could not start on this device.");
      // Turning the camera off or leaving meanwhile also ends up here, and is no failure.
      const stopped = e instanceof Error && e.name === "TrackInvalidError";
      if (current && !stopped) reportFailure("camera_effect");
    });
    return () => {
      current = false;
    };
  }, [cameraTrack, effect]);

  // A phone does not go to sleep in the middle of a call.
  useEffect(() => stayAwake(), []);
  useEffect(() => {
    if (connected) fetchPanels();
  }, [connected]);

  // One tip per call, never in the first two minutes or while the person is talking (D-026), and
  // never in a lesson or over something that people are looking at.
  const looking = useEffectEvent(
    () => boardOpen || props.className !== null || props.direct !== null || sharingIds().length > 0,
  );
  useEffect(() => {
    if (!props.tip) return;
    const timer = setInterval(() => {
      if (!room.localParticipant.isSpeaking && !looking()) {
        setShowTip(true);
        clearInterval(timer);
      }
    }, 120_000);
    return () => clearInterval(timer);
  }, [props.tip, room]);

  // The answer to "can you hear me?" stays for a moment, once per call.
  const answered = heardBy !== null;
  useEffect(() => {
    if (!answered) return;
    const timer = setTimeout(() => {
      heardDone.current = true;
      setHeardBy(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [answered]);

  // Short notices (share stopped, not allowed) fade after a few seconds.
  useEffect(() => {
    if (!notice) return;
    // On a slow device the page needs a moment before it shows anything at all.
    const timer = setTimeout(() => setNotice(null), notice === TOO_SLOW ? 20_000 : 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 9000);
    return () => clearTimeout(timer);
  }, [said]);

  // The breakout timer counts down once a second.
  useEffect(() => {
    if (!breakout.endsAt) return;
    const timer = setInterval(() => setNow(rightNow()), 1000);
    return () => clearInterval(timer);
  }, [breakout.endsAt]);

  const heardKnock = useRef(new Set<string>());
  // Hosts and co-hosts see who is waiting in the lobby (polled every 3 seconds).
  useEffect(() => {
    if (!isMod) return;
    let stop = false;
    async function poll() {
      const res = await fetch(`/api/meetings/${props.code}/lobby`, { cache: "no-store" }).catch(
        () => null,
      );
      if (res?.ok && !stop) {
        const data = (await res.json()) as {
          waiting: Waiting[];
          locked: boolean;
          rooms: number;
          hands: Hand[];
        };
        setRoomsOpen(data.rooms > 0);
        // The server knows them all, also after we changed rooms or came back.
        setRoomHands((h) => {
          const next = data.hands.filter((x) => x.id !== room.localParticipant.identity);
          return next.map((x) => x.id).join() === h.map((x) => x.id).join() ? h : next;
        });
        if (data.waiting.some((w) => !heardKnock.current.has(w.id))) knock();
        heardKnock.current = new Set(data.waiting.map((w) => w.id));
        setWaiting((prev) => {
          if (data.waiting.length > prev.length)
            setAnnounce(
              data.waiting.length === 1
                ? `${data.waiting[0]!.displayName} is asking to join`
                : `${data.waiting.length} people are asking to join`,
            );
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
  }, [isMod, props.code, room]);

  const local = room.localParticipant;
  const everyone: Participant[] = [local, ...Array.from(room.remoteParticipants.values())];
  const drawers = everyone
    .filter((p) => p.attributes.draw)
    .map((p) => ({ id: p.identity, name: p.name ?? "Someone" }));
  const micOn = local.isMicrophoneEnabled;
  const camOn = local.isCameraEnabled;
  // The video goes with the background: nobody who hid their room should suddenly show it.
  const tooSlow = useEffectEvent(() => {
    setEffect("none");
    setRememberEffect(false);
    saveEffect(props.code, "none", false);
    setNotice(TOO_SLOW);
    own.current.cam = true;
    void local
      .setCameraEnabled(false)
      .catch(() => undefined)
      .then(() => {
        own.current.cam = false;
        refresh();
      });
  });
  useEffect(() => {
    if (camOn && effect !== "none") return watchSlow(tooSlow);
  }, [camOn, effect]);
  useEffect(() => {
    heardAndSeen.current = { micOn, camOn, soundOnly };
  }, [micOn, camOn, soundOnly]);
  const remotes = keepOrder(order, [...room.remoteParticipants.keys()]).flatMap(
    (id) => room.remoteParticipants.get(id) ?? [],
  );
  const shown: Participant[] = [...remotes, local];
  const sharing = sharingIds();
  const presenterId = currentPresenter(sharing, shareStarted);
  const presenter = everyone.find((p) => p.identity === presenterId) ?? null;
  const shareSid = presenter?.getTrackPublication(Track.Source.ScreenShare)?.trackSid;
  const canShareHere = typeof window !== "undefined" && screenShareSupported(navigator);
  const sharingNow = local.isScreenShareEnabled;
  /** We share our own screen and do not draw on it. */
  const presenting = presenter?.isLocal === true && !drawing;
  /** Someone chosen to be large, by a host or by this person. */
  const large = everyone.find((p) => p.identity === (pin ?? spot)) ?? null;
  const speaker =
    everyone.length > 1 && large
      ? large
      : layout === "speaker" && everyone.length > 1
        ? (everyone.find((p) => p.identity === lastSpeaker && !p.isLocal) ??
          everyone.find((p) => !p.isLocal) ??
          null)
        : null;

  function sharingIds() {
    return [room.localParticipant, ...room.remoteParticipants.values()]
      .filter((p) => p.getTrackPublication(Track.Source.ScreenShare))
      .map((p) => p.identity);
  }
  /** From the host's breakout room back to everyone. Our server then tells this page to move. */
  async function backToMain() {
    const res = await fetch(`/api/meetings/${props.code}/room`, { method: "DELETE" }).catch(
      () => null,
    );
    if (!res?.ok) setNotice("Something went wrong. Check your connection and try again.");
  }
  /** The other side of the phone: to show what you see. */
  const turning = useRef(false);
  async function turnCamera() {
    const track = localCamera(room);
    if (!track || turning.current) return;
    turning.current = true;
    // While one camera stops and the other starts, nobody turned anything off.
    own.current.cam = true;
    const done = await turnAround(track);
    own.current.cam = false;
    turning.current = false;
    if (!done) setNotice("The other camera could not start.");
    else if (effect !== "none" && sideOf(track) === "environment") {
      setNotice("Your background is still on. Choose None to show what is around you.");
    }
    refresh();
  }
  /** False when it was not done. The person is told, and what the screen showed goes back. */
  async function post(path: "lobby" | "moderate" | "breakouts", body: object): Promise<boolean> {
    const send = () =>
      fetch(`/api/meetings/${props.code}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).catch(() => null);
    let res = await send();
    if (!res || res.status >= 502) {
      // A moment without connection, or Connect restarting.
      await new Promise((again) => setTimeout(again, 1500));
      res = await send();
    }
    if (res?.ok) return true;
    setNotice("Something went wrong. Check your connection and try again.");
    return false;
  }
  const asking = isMod && waiting.length > 0 && panel !== "people";
  async function decide(attendeeId: string, admit: boolean) {
    const before = waiting;
    setWaiting((w) => (attendeeId === "all" ? [] : w.filter((x) => x.id !== attendeeId)));
    if (!(await post("lobby", { attendeeId, admit }))) {
      setWaiting((w) => [...before.filter((b) => !w.some((x) => x.id === b.id)), ...w]);
    }
  }
  async function toggleHand() {
    const up = !hands.has(local.identity);
    setHands((h) => {
      const next = new Set(h);
      if (up) next.add(local.identity);
      else next.delete(local.identity);
      return next;
    });
    say(room, { t: "hand", up });
    if (inBreakout) {
      // The host is most likely in another room.
      setHandTold(null);
      setHandTold(await roomHand({ up }));
    }
  }
  /** Our hand in a breakout room, or (for a host) somebody else's that was dealt with. */
  async function roomHand(body: { up: boolean; id?: string }): Promise<boolean> {
    const res = await fetch(`/api/meetings/${props.code}/hand`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const said = res?.ok ? ((await res.json().catch(() => null)) as { ok: boolean } | null) : null;
    return said?.ok === true;
  }
  function roomHandDone(h: Hand) {
    setRoomHands((r) => r.filter((x) => x.id !== h.id));
    void roomHand({ up: false, id: h.id });
  }
  function chatNote(text: string) {
    setChat((c) => [
      ...c.slice(-199),
      { id: crypto.randomUUID(), from: "", text, at: new Date(), mine: false, note: true },
    ]);
  }
  function lowerHand(id: string) {
    if (inBreakout) {
      setRoomHands((r) => r.filter((x) => x.id !== id));
      void roomHand({ up: false, id });
    }
    setHands((h) => new Set([...h].filter((x) => x !== id)));
    void local
      .publishData(encodeCallMessage({ t: "lower" }), {
        reliable: true,
        destinationIdentities: [id],
      })
      .catch(() => undefined);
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
        setNotice("Your screen could not be shared. Try again.");
      }
    }
    refresh();
  }

  function addCaption(who: string, id: string, text: string, final: boolean, from?: string) {
    const at = Date.now();
    setCaptions((lines) => mergeCaption(lines, { id, who, text, final, at }, at));
    if (final && recorderRef.current) transcriptRef.current.push({ who, text, at });
    const said = from && shortLang(from);
    if (!said) return;
    spoken.current.add(said);
    const to = ccLangRef.current;
    if (!to || to === said) return;
    void translator(said, to)
      .then((t) => t?.translate(text))
      .then((translated) => {
        if (translated === undefined || ccLangRef.current !== to) return;
        setCaptions((lines) => lines.map((l) => (l.id === id ? { ...l, translated } : l)));
      })
      .catch(() => undefined);
  }

  // Caption my own speech while anyone in the room (me included) wants captions.
  const wantCaptions = ccOn || ccWanted.size > 0;
  useEffect(() => {
    if (!wantCaptions || !micOn || ccSupport !== "available") return;
    const stop = startCaptions(lang, (id, text, final) => {
      addCaption("You", id, text, final);
      if (final) keepWords(text);
      say(room, { t: "cap", id, text, final, l: lang });
    });
    return stop;
  }, [wantCaptions, micOn, ccSupport, lang, room]);

  useEffect(() => {
    if (wantCaptions && ccSupport === null) void captionSupport(lang).then(setCcSupport);
  }, [wantCaptions, ccSupport, lang]);

  // Coming back from a breakout room, from a dropped connection or from a reload: keeping goes on.
  const resumeLesson = useEffectEvent(() => {
    const mine = props.admitted.recording?.mine;
    if (keeper.current && (!mine || keeper.current.id !== mine.id)) lessonOver();
    if (keeper.current && !inBreakout) keeper.current.attach(room);
    else if (!keeper.current && mine && lessonSupported()) keepLesson(mine);
  });
  useEffect(() => {
    if (room.state === ConnectionState.Connected) return resumeLesson();
    const go = () => resumeLesson();
    room.once(RoomEvent.Connected, go);
    return () => void room.off(RoomEvent.Connected, go);
  }, [room]);

  // The words of a kept voice, so that the replay can be searched. Made on this device, like
  // captions, and only where the browser can already do that.
  const keepsWords =
    recording?.kind === "lesson" && Boolean(recording.voiceId) && !recording.paused && !inBreakout;
  const keepWords = useEffectEvent((text: string) => {
    if (keepsWords) void askReplay({ action: "words", text: text.slice(0, 500) });
  });
  useEffect(() => {
    if (keepsWords && ccSupport === null) void captionSupport(lang).then(setCcSupport);
    if (!keepsWords || wantCaptions || !micOn || ccSupport !== "available") return;
    return startCaptions(lang, (_id, text, final) => {
      if (final) keepWords(text);
    });
  }, [keepsWords, wantCaptions, micOn, ccSupport, lang]);

  async function toggleCaptions() {
    const on = !ccOn;
    setCcOn(on);
    ccRef.current = on;
    say(room, { t: "cc", on });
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

  async function chooseCaptionLanguage(to: string) {
    setCcLang(to);
    ccLangRef.current = to;
    setCaptions((lines) => lines.map((l) => ({ ...l, translated: undefined })));
    if (!to) return;
    // Now, while the press counts: the browser may have to download the language first.
    const from = [...spoken.current].filter((l) => l !== to);
    const got = await Promise.all(from.map((l) => translator(l, to)));
    if (got.some((t) => !t)) setNotice("This browser cannot translate from every language here.");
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
          : "Recording could not start. Try again.",
      );
      setRecBusy(false);
      return;
    }
    transcriptRef.current = [];
    recordStartRef.current = new Date();
    recorderRef.current = startRecorder(room, display, () => void finishRecording(false));
    setRecordingMine(true);
    setRecording({ by: room.localParticipant.name ?? "You", kind: "local" });
    setRecordNotice(false);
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

  const askReplay = (body: object) =>
    fetch(`/api/meetings/${props.code}/replay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);

  function keepLesson(mine: Mine) {
    keeper.current = new LessonKeeper(mine, () => lessonOver());
    if (!inBreakout) keeper.current.attach(room);
    setKeepingMine(true);
  }

  /** Keep this lesson for a replay: everyone is told by the server before anything is kept. */
  async function startLesson() {
    if (recBusy || recording) return;
    setRecBusy(true);
    startingLesson.current = true;
    const res = await askReplay({ action: "start" });
    startingLesson.current = false;
    setRecBusy(false);
    if (!res?.ok) {
      const why = res ? ((await res.json()) as { error?: string }).error : undefined;
      setRecording((r) => (r?.kind === "lesson" ? null : r));
      setNotice(
        why === "no_space"
          ? "Your file space is nearly full. Delete an old lesson or file first."
          : why === "already_recording"
            ? "Someone else is already recording this meeting."
            : "The lesson replay could not start. Try again.",
      );
      return;
    }
    const mine = (await res.json()) as Mine;
    setRecording({
      by: room.localParticipant.name ?? "You",
      kind: "lesson",
      voiceId: mine.voiceId,
    });
    setRecordNotice(false);
    keepLesson(mine);
  }

  /** Whoever stopped it: what is left is sent, and the replay is put together. */
  function lessonOver() {
    const k = keeper.current;
    if (!k) return;
    keeper.current = null;
    setKeepingMine(false);
    setRecording(null);
    setLessonDone(k.id);
    void k.finish();
  }

  async function stopLesson() {
    const res = await askReplay({ action: "stop" });
    if (!res?.ok) return setNotice("It could not be stopped. Try again.");
    setRecording(null);
    lessonOver();
  }

  /** What our server says about a pause, however it reaches us. */
  function followPause({ paused, sinceMs }: { paused: boolean; sinceMs: number }) {
    if (paused) keeper.current?.pause();
    else keeper.current?.resume(sinceMs);
    setRecording((r) => (r?.kind === "lesson" ? { ...r, paused } : r));
  }

  /** A private moment. The sound stops here at once, the rest with the answer. */
  async function pauseLesson(on: boolean) {
    if (recBusy) return;
    setRecBusy(true);
    if (on) keeper.current?.pause();
    let res = await askReplay({ action: on ? "pause" : "resume" });
    // Without an answer it may have happened or not. Asking again does no harm.
    for (let i = 0; i < 3 && (!res || res.status >= 500); i++) {
      await new Promise((r) => setTimeout(r, 1000));
      res = await askReplay({ action: on ? "pause" : "resume" });
    }
    setRecBusy(false);
    if (res?.ok) {
      const { sinceMs } = (await res.json()) as { sinceMs: number };
      return followPause({ paused: on, sinceMs });
    }
    // The sound stays off until they know more: better a gap than a private word too many.
    setNotice(
      on ? "The whiteboard is still kept. Press Pause again." : "It is still paused. Try again.",
    );
  }

  async function keepMyVoice(on: boolean) {
    setRecordNotice(false);
    const res = await askReplay({ action: "voice", on });
    if (!res?.ok) {
      setNotice(on ? "Your voice is not kept. Try again." : "Something went wrong. Try again.");
      return;
    }
    const { voiceId } = (await res.json()) as { voiceId: string | null };
    setRecording((r) => (r?.kind === "lesson" ? { ...r, voiceId } : r));
    setNotice(voiceId ? "Your voice is kept from now on." : "Your voice was removed.");
  }

  async function markMoment() {
    const res = await askReplay({ action: "mark" });
    const ok = res?.ok ? ((await res.json()) as { ok: boolean }).ok : false;
    setNotice(ok ? "Marked. Only you see it in the replay." : "It was not marked.");
  }

  /** Our own microphone. False when it did not start. */
  async function switchMic(on: boolean) {
    own.current.mic = true;
    await local.setMicrophoneEnabled(on).catch(() => {
      if (on) setNotice(blocked("microphone"));
    });
    own.current.mic = false;
  }
  async function toggleMic() {
    if (!micOn && !permissionAllows(local.permissions, "microphone")) {
      setNotice("The host has turned off unmuting. Raise your hand to ask to talk.");
      return;
    }
    await switchMic(!micOn);
    refresh();
  }
  async function toggleCam() {
    if (!camOn && !permissionAllows(local.permissions, "camera")) {
      setNotice("The host has turned off video for participants.");
      return;
    }
    own.current.cam = camOn;
    await local
      .setCameraEnabled(!camOn, camOn ? undefined : cameraWith(effect))
      .catch(() => setNotice(blocked("camera")));
    own.current.cam = false;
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
        deviceId: room.getActiveDevice("audioinput") ?? props.choices.micId,
      })
      .catch(() => setNotice("Your microphone could not be restarted. Try again."));
  }

  function toggleBoard() {
    const open = !boardOpen;
    setBoardOpen(open);
    if (open && sharingNow) void toggleShare();
    else if (open && presenter)
      setNotice(`The whiteboard opens when ${presenter.name ?? "the presenter"} stops presenting.`);
    if (!isMod) return;
    say(room, { t: "board", open });
    // For people who join later, and for the host after leaving and coming back.
    void fetch(`/api/meetings/${props.code}/board`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ open }),
    }).catch(() => undefined);
  }

  function openChat() {
    setPanel((p) => (p === "chat" ? "none" : "chat"));
    setUnread(0);
    setSaid(null);
  }
  function toggleNotes() {
    setPanel((p) => (p === "notes" ? "none" : "notes"));
    setNewNotes(false);
  }
  // Guests have no account to keep notes for, and a direct call is only a conversation.
  const direct = props.direct !== null;
  // Phones and tablets have a camera on each side.
  const canTurn = camOn && typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const onTurn = canTurn ? () => void turnCamera() : undefined;
  const keepsNotes = !props.direct && role !== "guest";
  /** Like putting down a phone: over for both. */
  async function hangUp() {
    if (props.direct) await endDirectCall(props.direct.meetingId);
    await room.disconnect();
  }
  // Left alone after talking: over soon, and later when a lost connection may come back.
  const alone = props.direct !== null && hadCompany && remotes.length === 0;
  const goodbye = useEffectEvent(() => void hangUp());
  useEffect(() => {
    if (!alone) return;
    const t = setTimeout(goodbye, cutOff ? 90_000 : 12_000);
    return () => clearTimeout(t);
  }, [alone, cutOff]);
  // Closing the page while it still rings stops the ringing.
  const rings = props.direct?.caller && !hadCompany ? props.direct.meetingId : null;
  useEffect(() => {
    if (!rings) return;
    const gone = () => void endDirectCall(rings);
    window.addEventListener("pagehide", gone);
    return () => window.removeEventListener("pagehide", gone);
  }, [rings]);
  const handUp = hands.has(local.identity);
  const waitingHands: Hand[] = [
    ...[...hands].flatMap((id) => {
      const p = room.remoteParticipants.get(id);
      return p ? [{ id, name: p.name ?? "Someone", room: null }] : [];
    }),
    // Someone in the room we are in needs no "Go to Room 1": they are right here.
    ...roomHands
      .filter((h) => !hands.has(h.id))
      .map((h) => (h.room === breakout.room ? { ...h, room: null } : h)),
  ];
  // The two shortcuts people know from Meet, and Escape to close a panel.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape" && panel !== "none" && !document.querySelector("[data-menu]")) {
      setPanel("none");
      return;
    }
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.repeat) return;
    const key = e.key.toLowerCase();
    if (key !== "d" && key !== "e") return;
    e.preventDefault();
    void (key === "d" ? toggleMic() : toggleCam());
  });
  useEffect(() => {
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  // Hold the space bar to talk while muted, as in Zoom and Teams. Never while something has the
  // keyboard: there a space is a space, or a press.
  const talking = useRef(false);
  const holdToTalk = useEffectEvent(async (e: KeyboardEvent) => {
    if (e.code !== "Space" || e.repeat || talking.current || micOn) return;
    const at = document.activeElement;
    if (at && at !== document.body && at !== main.current) return;
    e.preventDefault();
    if (!permissionAllows(local.permissions, "microphone")) return toggleMic();
    talking.current = true;
    setNotice("You can be heard while you hold the space bar.");
    await switchMic(true);
    // Let go before the microphone had started.
    if (!talking.current) await switchMic(false);
    refresh();
  });
  const letGo = useEffectEvent(() => {
    if (!talking.current) return;
    talking.current = false;
    void switchMic(false).then(() => refresh());
  });
  useEffect(() => {
    const down = (e: KeyboardEvent) => void holdToTalk(e);
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") letGo();
    };
    const away = () => letGo();
    document.addEventListener("keydown", down);
    document.addEventListener("keyup", up);
    window.addEventListener("blur", away);
    return () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener("keyup", up);
      window.removeEventListener("blur", away);
    };
  }, []);

  const polls = activities.data?.polls ?? [];
  const openPoll = polls.find((p) => p.state === "open");
  // Results are shown to people who saw the question, not to someone who joined after it.
  if (openPoll && !askedPolls.has(openPoll.id))
    setAskedPolls(new Set([...askedPolls, openPoll.id]));
  const lastPoll = openPoll ?? polls.find((p) => p.state === "closed");
  const pollNow =
    !isMod &&
    panel !== "activities" &&
    lastPoll &&
    closedPoll !== `${lastPoll.id} ${lastPoll.state}` &&
    (lastPoll.state === "open" ? lastPoll.mine === null : askedPolls.has(lastPoll.id))
      ? lastPoll
      : null;
  const timer = activities.data?.timer ?? null;
  const showActivities = () => {
    setPanel((p) => (p === "activities" ? "none" : "activities"));
    if (newQuestions) setActTab("questions");
    setNewQuestions(false);
  };

  // A call to one person says "Calling" meanwhile, and shows it itself.
  if (!connected && !direct) {
    return <Connecting title={props.title} onLeave={() => void room.disconnect()} />;
  }
  return (
    <div className="flex h-dvh flex-col bg-[#0f1319] text-[#eef1f6]">
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>
      <KeepPlace />
      <AudioRenderer room={room} />
      {audioBlocked ? (
        <div className="flex items-center justify-center gap-3 bg-[#2a4478] px-4 py-2 text-sm">
          Your browser paused the sound.
          <button
            type="button"
            onClick={() => void room.startAudio()}
            className="rounded-md bg-white px-3 py-1 font-medium text-[#0f1319]"
          >
            Turn on sound
          </button>
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1 gap-3 p-3">
        <main
          id="main"
          ref={main}
          tabIndex={-1}
          className="relative flex min-w-0 flex-1 flex-col outline-none"
          aria-label="Video"
        >
          {role === "guest" ? null : <OtherCall />}
          {banner ? (
            <p
              role="alert"
              className="absolute top-2 left-1/2 z-10 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-2 rounded-md bg-[#fff5db] px-4 py-2 text-sm font-medium text-[#5c4200] shadow"
            >
              {banner}
              {banner === WEAK && !soundOnly ? (
                <button
                  type="button"
                  onClick={() => onlySound(true)}
                  className="-my-1 -mr-2 h-11 shrink-0 rounded-md px-3 font-semibold underline underline-offset-2"
                >
                  Sound only
                </button>
              ) : null}
            </p>
          ) : null}
          {inBreakout ? (
            <p className="mb-2 self-center rounded-md bg-[#222936] px-3 py-1 text-sm">
              <span className="font-semibold">Room {breakout.room}</span>
              {breakout.endsAt ? (
                <span className="text-[#b6bfcd]">, closes in {timeLeft(breakout.endsAt, now)}</span>
              ) : null}
            </p>
          ) : null}
          {timer ? (
            <Countdown
              key={timer.endsAt}
              timer={timer}
              ahead={activities.ahead}
              onOver={() => setAnnounce("Time is up")}
            />
          ) : null}
          {pollNow ? (
            <PollCard
              key={`${pollNow.id} ${pollNow.state}`}
              poll={pollNow}
              onAnswer={(choices) => activities.send({ do: "vote", id: pollNow.id, choices })}
              onClose={() => setClosedPoll(`${pollNow.id} ${pollNow.state}`)}
            />
          ) : null}
          <ReactionsShown list={reactions} />
          {small ? (
            <FloatingCall
              to={small}
              who={presenter ?? speaker ?? remotes[0] ?? local}
              hand={false}
              micOn={micOn}
              camOn={camOn}
              onMic={() => void toggleMic()}
              onCam={() => void toggleCam()}
              onLeave={() => void (props.direct ? hangUp() : room.disconnect())}
            />
          ) : null}
          {recording ? (
            <KeptLabel
              kept={recording}
              mine={keepingMine || recordingMine}
              away={inBreakout}
              above={boardOpen || presenter !== null}
              onStop={
                recordingMine
                  ? () => void finishRecording(false)
                  : recording.kind === "lesson" && isMod && props.admitted.adult
                    ? () => void stopLesson()
                    : null
              }
              onPause={keepingMine ? (on) => void pauseLesson(on) : null}
              onVoice={
                recording.kind === "lesson" && props.admitted.adult && !keepingMine
                  ? (on) => void keepMyVoice(on)
                  : null
              }
              onMark={
                recording.kind === "lesson" && props.signedIn ? () => void markMoment() : null
              }
            />
          ) : lessonDone ? (
            <p
              role="status"
              className={`flex items-center gap-2 rounded-md py-1 pr-1 pl-3 text-sm font-medium ${boardOpen || presenter ? "mb-2 self-start bg-[#222936]" : "absolute top-2 left-2 z-10 bg-black/70"}`}
            >
              Lesson replay saved
              <a
                href={`/lessons/${lessonDone}`}
                target="_blank"
                className="flex h-9 items-center rounded-md px-2 text-[#8ab4f8] hover:bg-white/10"
              >
                Open
              </a>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setLessonDone(null)}
                className="grid size-9 place-items-center rounded-md hover:bg-white/10"
              >
                <CallIcon name="x" size={18} />
              </button>
            </p>
          ) : null}
          <BackInCall
            direct={props.direct !== null}
            close={() => {
              const open = panel !== "none" || document.querySelector("[data-menu]") !== null;
              // Escape closes whichever of them is on top.
              if (open) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
              return open;
            }}
            leave={() => void (props.direct ? hangUp() : room.disconnect())}
          />
          {recordNotice && recording ? (
            <KeptNotice
              kept={recording}
              mayKeepVoice={props.admitted.adult}
              onVoice={() => void keepMyVoice(true)}
              onLeave={() => void room.disconnect()}
              onClose={() => setRecordNotice(false)}
            />
          ) : null}
          {hostMessage ? (
            <div
              role="alert"
              className="absolute top-12 left-1/2 z-10 flex max-w-lg -translate-x-1/2 items-start gap-3 rounded-lg border border-[#3a4352] bg-[#222936] px-4 py-3 shadow-lg"
            >
              <p className="text-sm">
                <span className="font-semibold">Message from {hostMessage.from}</span>
                <span className="block text-[#dadce0]">{hostMessage.text}</span>
              </p>
              <button
                type="button"
                onClick={() => setHostMessage(null)}
                className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-white"
              >
                OK
              </button>
            </div>
          ) : null}
          {presenter || boardOpen || speaker ? (
            <div
              className={`flex min-h-0 flex-1 gap-2 ${presenting ? "flex-col" : "max-lg:flex-col-reverse"}`}
            >
              {presenter ? (
                <ShareStage
                  key={shareSid ?? presenter.identity}
                  room={room}
                  presenter={presenter}
                  isHost={isMod}
                  drawing={drawing}
                  onDrawing={setDrawing}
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
                  title={props.title}
                  userName={local.name ?? "Guest"}
                  signedIn={props.signedIn}
                  onClose={toggleBoard}
                  onEveryoneDraws={setEveryoneDraws}
                  onLeft={props.onBoardLeft}
                  drawers={drawers}
                  onStopDrawing={(id) =>
                    void post("moderate", { action: "revoke_draw", identity: id })
                  }
                />
              ) : speaker ? (
                <section
                  className="relative flex min-h-0 min-w-0 flex-1"
                  aria-label={large ? "Shown large" : "Speaker"}
                >
                  <Tile participant={speaker} hand={hands.has(speaker.identity)} />
                  {large && (pin || isMod) ? (
                    <button
                      type="button"
                      onClick={() => (pin ? setPin(null) : spotlight(null))}
                      className="absolute right-3 bottom-3 min-h-11 rounded-md bg-black/70 px-4 text-sm font-medium hover:bg-black/85"
                    >
                      {pin ? "Show everyone again" : "Stop showing large"}
                    </button>
                  ) : null}
                </section>
              ) : null}
              {presenting ? (
                // Your own screen needs no space here: the people do.
                <Gallery
                  remotes={remotes}
                  local={local}
                  hands={hands}
                  onMore={() => setPanel("people")}
                  onTurn={onTurn}
                />
              ) : (
                // Other video moves to a strip beside the stage, or above it on small screens.
                <section
                  className="flex shrink-0 gap-2 max-lg:h-20 max-lg:overflow-x-auto lg:w-48 lg:flex-col lg:overflow-y-auto flat:hidden"
                  aria-label="Other video"
                >
                  {shown
                    .filter((p) => p !== speaker)
                    .slice(0, 6)
                    .map((p) => (
                      <div key={p.identity} className="relative aspect-video shrink-0">
                        <div className="absolute inset-0">
                          <Tile participant={p} hand={hands.has(p.identity)} small />
                        </div>
                      </div>
                    ))}
                </section>
              )}
            </div>
          ) : props.direct && remotes.length === 0 ? (
            <Calling {...props.direct} left={hadCompany} cutOff={cutOff}>
              {camOn ? <Tile participant={local} hand={false} small onTurn={onTurn} /> : null}
            </Calling>
          ) : (
            <div className="flex min-h-0 flex-1 gap-3 max-md:flex-col">
              <Gallery
                remotes={remotes}
                local={local}
                hands={hands}
                onMore={() => setPanel("people")}
                onTurn={onTurn}
              />
              {remotes.length === 0 && panel === "none" && !inBreakout && !props.practice ? (
                <div className="max-h-full shrink-0 self-center overflow-y-auto rounded-lg max-md:w-full md:w-80">
                  <AlonePanel
                    title={props.title}
                    isHost={isHost}
                    othersLeft={hadCompany}
                    invited={props.invited}
                    ofClass={props.className}
                    onRooms={isMod && roomsOpen ? () => setPanel("rooms") : null}
                  />
                </div>
              ) : null}
            </div>
          )}
          {/* What passes by lies over the picture, so the picture never jumps. */}
          <div
            className={`pointer-events-none absolute inset-x-2 z-10 flex flex-col items-center gap-2 ${
              // Above your own small picture.
              remotes.length === 1 && !presenter && !boardOpen
                ? "bottom-3 max-sm:bottom-24"
                : boardOpen
                  ? "bottom-20" // Above Undo and the zoom of the whiteboard.
                  : "bottom-3"
            }`}
          >
            {said ? (
              <button
                type="button"
                onClick={openChat}
                className="pointer-events-auto max-w-lg rounded-lg bg-[#222936] px-4 py-2.5 text-left shadow-[0_4px_20px_rgba(0,0,0,0.5)] hover:bg-[#2e3644]"
              >
                <span className="font-semibold">{said.from}</span>
                <span className="line-clamp-3 break-words">{said.text}</span>
              </button>
            ) : null}
            {notice && !(notice === MUTED_TALK && micOn) ? (
              <p role="alert" className="rounded-md bg-[#222936] px-4 py-2 shadow-lg">
                {notice}
              </p>
            ) : null}
            {heardBy && !notice ? (
              <p role="status" className="rounded-md bg-black/70 px-4 py-2 font-medium">
                {remotes.length > 1
                  ? `${Math.min(heardBy.length, remotes.length)} of ${remotes.length} people can hear you`
                  : `${firstName(heardBy[0]!)} can hear you`}
              </p>
            ) : null}
            {ccOn && canTranslate() ? (
              <label className="pointer-events-auto flex items-center gap-2 rounded-md bg-black/75 py-1 pr-1 pl-3 text-sm">
                Captions in
                <select
                  value={ccLang}
                  onChange={(e) => void chooseCaptionLanguage(e.target.value)}
                  className="h-11 rounded-md bg-[#222936] px-2"
                >
                  <option value="">The language spoken</option>
                  {CAPTION_LANGUAGES.map((l) => (
                    <option key={l} value={l} lang={l}>
                      {languageName(l)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {ccOn && captions.length > 0 ? (
              <div
                className="w-fit max-w-3xl space-y-0.5 rounded-md bg-black/75 px-4 py-2 text-lg leading-snug"
                aria-label="Captions"
                role="region"
              >
                {captions.map((c) => (
                  <p key={c.id} lang={ccLang && c.translated ? ccLang : undefined}>
                    <span className="font-semibold text-[#b6bfcd]">{c.who}: </span>
                    {(ccLang && c.translated) || c.text}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        </main>
        {panel !== "none" ? (
          <aside
            ref={aside}
            className="flex w-full max-w-[22rem] flex-col rounded-lg bg-[#1a202a] max-md:fixed max-md:inset-0 max-md:z-20 max-md:max-w-none max-md:rounded-none"
            aria-label={PANEL_TITLES[panel]}
          >
            <div className="flex items-center justify-between px-4 pt-3 pb-2">
              <h2 tabIndex={-1} className="text-base font-semibold outline-none">
                {panel === "people" ? `People (${everyone.length})` : PANEL_TITLES[panel]}
              </h2>
              <button
                type="button"
                onClick={() => setPanel("none")}
                aria-label="Close panel"
                className="grid size-11 place-items-center rounded-md text-[#b6bfcd] hover:bg-white/10"
              >
                <CallIcon name="x" size={22} />
              </button>
            </div>
            {panel === "chat" ? (
              <ChatPanel lines={chat} onSend={sendChat} canSend={perms.chat || isMod} />
            ) : panel === "notes" ? (
              <div className="dark flex min-h-0 flex-1 flex-col text-text">
                <CallNotebook
                  code={props.code}
                  version={notesVersion}
                  onChanged={() => say(room, { t: "notes" })}
                />
              </div>
            ) : panel === "rooms" && isMod ? (
              <BreakoutPanel
                code={props.code}
                myRoom={breakout.room}
                onAction={async (body) => {
                  if (!(await post("breakouts", body))) return;
                  const { action } = body as { action?: string };
                  if (action === "open") setRoomsOpen(true);
                  else if (action === "close") setRoomsOpen(false);
                }}
              />
            ) : panel === "activities" ? (
              <ActivitiesPanel
                data={activities.data}
                send={activities.send}
                problem={activities.problem}
                isMod={isMod}
                tab={actTab}
                onTab={setActTab}
              />
            ) : panel === "tablet" ? (
              <TabletPanel code={props.code} />
            ) : panel === "effects" ? (
              <EffectsPanel
                effect={effect}
                remember={rememberEffect}
                error={effectError}
                cameraOn={camOn}
                noise={noise}
                room={room}
                onNoise={(on) => void chooseNoise(on)}
                onChoose={(id) => {
                  setEffectError(null);
                  setEffect(id);
                  saveEffect(props.code, id, rememberEffect);
                }}
                onRemember={(on) => {
                  setRememberEffect(on);
                  saveEffect(props.code, effect, on);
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
                code={props.code}
                direct={direct}
                locked={locked}
                perms={perms}
                choosePens={boardOpen && !everyoneDraws}
                large={{ spot, pin }}
                onSpot={spotlight}
                onPin={setPin}
                onPick={pickSomeone}
                onDecide={decide}
                onModerate={async (body) => {
                  const before = { locked, perms };
                  if (body.action === "lock" || body.action === "unlock")
                    setLocked(body.action === "lock");
                  // Show the new setting at once; the server confirms it to everyone.
                  const [key, value] = body.action.split("_");
                  if (key === "share") setPerms((p) => ({ ...p, share: value as "host" }));
                  else if ((key === "chat" || key === "unmute" || key === "camera") && value)
                    setPerms((p) => ({ ...p, [key]: value === "on" }));
                  if (!(await post("moderate", body))) {
                    setLocked(before.locked);
                    setPerms(before.perms);
                  }
                  refresh();
                }}
              />
            )}
          </aside>
        ) : null}
      </div>
      {props.practice ? (
        <PracticeBar
          code={props.code}
          here={remotes.length > 0}
          handUp={waitingHands.length > 0}
          micOn={micOn}
          boardOpen={boardOpen}
          mic={() =>
            local.getTrackPublication(Track.Source.Microphone)?.track?.mediaStreamTrack ?? null
          }
        />
      ) : null}
      {asking ? (
        <AskingLine
          people={waiting}
          onDecide={(id, admit) => void decide(id, admit)}
          onSeeWho={() => setPanel("people")}
        />
      ) : null}
      {isMod ? (
        <HandsLine
          behind={asking}
          hands={waitingHands}
          onTalk={(h) => {
            void post("moderate", { action: "allow_talk", identity: h.id });
            lowerHand(h.id);
          }}
          onDraw={
            boardOpen && !everyoneDraws
              ? (h) => {
                  void post("moderate", { action: "allow_draw", identity: h.id });
                  lowerHand(h.id);
                }
              : undefined
          }
          onLower={(h) => (h.room ? roomHandDone(h) : lowerHand(h.id))}
          onLowerAll={() =>
            waitingHands.forEach((h) => (h.room ? roomHandDone(h) : lowerHand(h.id)))
          }
          onJoin={(h) => {
            // The hand stays up until it is dealt with, also once we are there.
            void post("breakouts", { action: "join", to: h.room });
          }}
        />
      ) : handUp ? (
        <p className="mx-auto mb-1 px-4 py-1.5 text-[0.9375rem] font-medium text-[#fde293]">
          {myHandText(
            [...hands].indexOf(local.identity),
            remotes.some((p) => isModRole(p.attributes.role)),
            inBreakout ? handTold : null,
          )}
        </p>
      ) : null}
      {showTip && props.tip && !asking && waitingHands.length === 0 ? (
        <aside
          aria-labelledby="call-tip"
          className="mx-auto mb-1 w-full max-w-md rounded-lg border border-[#404a5a] flat:hidden bg-[#222936] px-4 py-3 shadow-lg"
        >
          <p id="call-tip" className="font-semibold">
            Tip: {props.tip.title}
          </p>
          <p className="mt-1 text-sm text-[#dadce0]">{props.tip.body}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const never = new FormData(e.currentTarget).get("never") === "on";
              setShowTip(false);
              // Not a server action: its answer can load the page again, which ends the call.
              void fetch("/api/me/tips", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tipId: props.tip?.id, never }),
              }).catch(() => undefined);
            }}
            className="mt-3 flex items-center gap-3"
          >
            <label className="mr-auto flex items-center gap-2 text-sm text-[#b6bfcd]">
              <input type="checkbox" name="never" className="size-4" />
              No more tips
            </label>
            <button
              type="submit"
              className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-white"
            >
              OK
            </button>
          </form>
        </aside>
      ) : null}
      {/* The room for buttons is measured in the reader's own letters. */}
      <div className="@container/bar shrink-0">
        <div
          className="flex items-center justify-center gap-1 px-2 pt-1 pb-[calc(0.5rem+env(safe-area-inset-bottom))] @3xl/bar:px-3"
          role="toolbar"
          aria-label="Call controls"
        >
          <p className="hidden min-w-0 flex-1 truncate pl-2 text-[0.9375rem] font-medium @7xl/bar:block">
            {props.direct ? props.direct.other.name : props.title}
          </p>
          <div className="flex items-center gap-1 @max-3xl/bar:w-full @max-3xl/bar:max-w-lg @max-3xl/bar:justify-between">
            <ToolButton
              icon={micOn ? "mic" : "micOff"}
              label={micOn ? "Mute" : "Unmute"}
              warn={!micOn}
              keys="Control+D"
              onClick={() => void toggleMic()}
            />
            <ToolButton
              icon={camOn ? "cam" : "camOff"}
              label={camOn ? "Stop video" : "Start video"}
              warn={!camOn}
              keys="Control+E"
              onClick={() => void toggleCam()}
            />
            {canShareHere && !direct ? (
              <ToolButton
                icon="share"
                label={sharingNow ? "Stop sharing" : "Share screen"}
                on={sharingNow}
                onClick={() => void toggleShare()}
                className="@max-3xl/bar:hidden"
              />
            ) : null}
            {/* The meeting whiteboard belongs to the main room. */}
            {!inBreakout && !direct ? (
              <ToolButton
                icon="board"
                label="Whiteboard"
                pressed={boardOpen}
                onClick={toggleBoard}
                className="@max-3xl/bar:hidden"
              />
            ) : null}
            {direct ? null : (
              <ToolButton
                icon="hand"
                label={handUp ? "Lower hand" : "Raise hand"}
                on={handUp}
                onClick={() => void toggleHand()}
                className="@max-3xl/bar:hidden"
              />
            )}
            <ToolButton
              icon="chat"
              label="Chat"
              pressed={panel === "chat"}
              badge={unread}
              onClick={openChat}
              className={direct ? undefined : "@3xl/bar:hidden"}
            />
            {direct ? null : (
              <ToolMenu icon="smile" label="React" wide>
                <ReactionRow onReact={react} />
              </ToolMenu>
            )}
            <ToolMenu
              icon="more"
              label="More"
              badge={isMod && !direct ? waiting.length : 0}
              badgeClass="@3xl/bar:hidden"
            >
              {direct ? null : <ReactionRow onReact={react} className="mb-1 @5xl/bar:hidden" />}
              {canTurn ? (
                <MenuItem
                  icon="turn"
                  label="Turn camera around"
                  onClick={() => void turnCamera()}
                />
              ) : null}
              {direct ? null : (
                <>
                  <MenuItem
                    icon="people"
                    label="People"
                    badge={isMod ? waiting.length : 0}
                    onClick={() => setPanel("people")}
                    className="@3xl/bar:hidden"
                  />
                  <MenuItem
                    icon="hand"
                    label={handUp ? "Lower hand" : "Raise hand"}
                    on={handUp}
                    onClick={() => void toggleHand()}
                    className="@3xl/bar:hidden"
                  />
                </>
              )}
              {!inBreakout ? (
                <MenuItem
                  icon="board"
                  label="Whiteboard"
                  pressed={boardOpen}
                  onClick={toggleBoard}
                  className={direct ? undefined : "@3xl/bar:hidden"}
                />
              ) : null}
              {!inBreakout && isHost ? (
                <MenuItem
                  icon="pen"
                  label="Write on a tablet"
                  detail="The whiteboard there, the call here."
                  onClick={() => {
                    if (!boardOpen) toggleBoard();
                    setPanel("tablet");
                  }}
                />
              ) : null}
              {canShareHere ? (
                <MenuItem
                  icon="share"
                  label={sharingNow ? "Stop sharing" : "Share screen"}
                  on={sharingNow}
                  onClick={() => void toggleShare()}
                  className={direct ? undefined : "@3xl/bar:hidden"}
                />
              ) : null}
              {keepsNotes ? (
                <MenuItem
                  icon="notes"
                  label="Notes"
                  badge={newNotes ? 1 : 0}
                  onClick={toggleNotes}
                  className="@5xl/bar:hidden"
                />
              ) : null}
              {direct ? null : (
                <MenuItem
                  icon="poll"
                  label="Polls and questions"
                  badge={newQuestions ? 1 : 0}
                  onClick={showActivities}
                />
              )}
              <MenuItem
                icon="cc"
                label="Captions"
                pressed={ccOn}
                onClick={() => void toggleCaptions()}
              />
              <MenuItem
                icon="effects"
                label="Background and sound"
                onClick={() => setPanel((p) => (p === "effects" ? "none" : "effects"))}
              />
              {direct ? null : (
                <MenuItem
                  icon="speaker"
                  label="Speaker view"
                  pressed={layout === "speaker"}
                  onClick={() => setLayout((l) => (l === "speaker" ? "gallery" : "speaker"))}
                />
              )}
              <MenuItem
                icon="sound"
                label="Sound only"
                detail="No video from others. Uses far less data."
                pressed={soundOnly}
                onClick={() => onlySound(!soundOnly)}
              />
              {canFloat() ? (
                <MenuItem
                  icon="float"
                  label="Small window"
                  detail="Stays on top while you do something else."
                  pressed={small !== null}
                  onClick={() => void float()}
                />
              ) : null}
              {isMod && recordingSupported(navigator) && !recording ? (
                <MenuItem
                  icon="rec"
                  label="Record"
                  detail="Saved on your computer. Everyone is told."
                  onClick={() => void startRecording()}
                />
              ) : null}
              {isMod &&
              !direct &&
              !inBreakout &&
              !recording &&
              !props.practice &&
              props.admitted.adult &&
              lessonSupported() ? (
                <MenuItem
                  icon="board"
                  label="Lesson replay"
                  detail="Keeps the whiteboard and your voice. Everyone is told."
                  onClick={() => void startLesson()}
                />
              ) : null}
              {isMod && !direct ? (
                <MenuItem
                  icon="rooms"
                  label="Breakout rooms"
                  onClick={() => setPanel((p) => (p === "rooms" ? "none" : "rooms"))}
                />
              ) : null}
              <MenuItem icon="chat" label="Send feedback" onClick={askFeedback} />
            </ToolMenu>
            {/* The host decides what leaving means while other people are still here. */}
            {props.direct ? (
              <ToolButton
                icon="end"
                label="End call"
                onClick={() => void hangUp()}
                className={LEAVE}
              />
            ) : inBreakout || (isHost && remotes.length > 0) ? (
              <ToolMenu icon="end" label="Leave" className={LEAVE} align="end">
                {inBreakout ? (
                  <MenuItem
                    icon="rooms"
                    label="Back to the main room"
                    onClick={() => void backToMain()}
                  />
                ) : null}
                <MenuItem
                  icon="end"
                  label="Leave the meeting"
                  detail={remotes.length > 0 ? "The others can carry on without you." : undefined}
                  onClick={() => void room.disconnect()}
                />
                {isHost ? (
                  <MenuItem
                    icon="x"
                    label="End meeting for everyone"
                    danger
                    onClick={() => void post("moderate", { action: "end" })}
                  />
                ) : null}
              </ToolMenu>
            ) : (
              <ToolButton
                icon="end"
                label="Leave"
                onClick={() => void room.disconnect()}
                className={LEAVE}
              />
            )}
          </div>
          <div
            className={`flex-1 items-center justify-end gap-1 @max-3xl/bar:hidden ${direct ? "hidden @7xl/bar:flex" : "flex"}`}
          >
            {keepsNotes ? (
              <ToolButton
                icon="notes"
                label="Notes"
                pressed={panel === "notes"}
                badge={newNotes ? 1 : 0}
                onClick={toggleNotes}
                className="@max-5xl/bar:hidden"
              />
            ) : null}
            {direct ? null : (
              <>
                <ToolButton
                  icon="chat"
                  label="Chat"
                  pressed={panel === "chat"}
                  badge={unread}
                  onClick={openChat}
                />
                <ToolButton
                  icon="people"
                  label="People"
                  pressed={panel === "people"}
                  badge={isMod ? waiting.length : 0}
                  onClick={() => setPanel((p) => (p === "people" ? "none" : "people"))}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const endDirectCall = (meeting: string) =>
  fetch("/api/calls/hang-up", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ meeting }),
  }).catch(() => undefined);

const LEAVE =
  "[&>span:first-child]:bg-[#d93025] [&>span:first-child]:text-white hover:[&>span:first-child]:bg-[#b3261e] @3xl/bar:ml-3";

/** Plays everyone else's microphone. Hidden: sound has no visual. */
function AudioRenderer({ room }: { room: Room }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const attach = (track: Track) => {
      if (track.kind !== Track.Kind.Audio) return;
      if (track.attachedElements.some((el) => host.contains(el))) return;
      const el = track.attach();
      host.appendChild(el);
    };
    const detach = (track: Track) => {
      if (track.kind === Track.Kind.Audio) track.detach().forEach((el) => el.remove());
    };
    room.on(RoomEvent.TrackSubscribed, attach).on(RoomEvent.TrackUnsubscribed, detach);
    // Whoever was here first: their sound can arrive before this is on the page, and is not
    // announced again (D-101).
    for (const p of room.remoteParticipants.values()) {
      for (const pub of p.trackPublications.values()) if (pub.track) attach(pub.track);
    }
    return () => {
      room.off(RoomEvent.TrackSubscribed, attach).off(RoomEvent.TrackUnsubscribed, detach);
    };
  }, [room]);
  return <div ref={ref} hidden />;
}

const TOO_SLOW = "Your video is off. This device is too slow for a background.";

const stopped = (what: "microphone" | "camera") =>
  `Your ${what} stopped working. Check that it is connected, then turn it on again.`;

/** The browser said no, or the device is missing or busy in another app. */
const blocked = (what: "microphone" | "camera") =>
  `Connect cannot use your ${what}. Allow it with the icon beside the web address, and close other apps that use it. Then press the button again.`;
