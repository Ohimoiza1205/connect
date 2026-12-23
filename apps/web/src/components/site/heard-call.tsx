"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { AutoVideo } from "./auto-video";
import { clips } from "./media";
import { PauseButton } from "./pause-button";
import { You } from "./you";

/*
 * One call, used in other ways (round 29): larger, or without looking. Labels and announcements are
 * those of the real call (components/call/in-call.tsx), so keep them in step.
 */

const views = [
  { id: "usual", label: "As usual" },
  { id: "large", label: "Larger" },
  { id: "closed", label: "Eyes closed" },
] as const;
type View = (typeof views)[number]["id"];

/** Only a voice that lives on this device: some browsers send the words away to be spoken. */
const voiceHere = () => {
  const own = window.speechSynthesis?.getVoices().filter((v) => v.localService) ?? [];
  return (
    own.find((v) => v.lang.startsWith("en") && v.default) ?? own.find((v) => /^en/.test(v.lang))
  );
};

export function HeardCall() {
  const [view, setView] = useState<View>("usual");
  const [said, setSaid] = useState({ n: 0, text: `${clips.sam.name} joined` });
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [hand, setHand] = useState(false);
  const [aloud, setAloud] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);

  useEffect(() => {
    const synth = window.speechSynthesis as SpeechSynthesis | undefined;
    if (!synth) return;
    // Voices are often ready only a moment after the page.
    const look = () => setCanSpeak(Boolean(voiceHere()));
    look();
    synth.addEventListener?.("voiceschanged", look);
    return () => {
      synth.removeEventListener?.("voiceschanged", look);
      synth.cancel();
    };
  }, []);

  function speak(text: string) {
    const voice = voiceHere();
    if (!voice) return;
    const words = new SpeechSynthesisUtterance(text);
    words.voice = voice;
    words.lang = voice.lang;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(words);
  }
  function say(text: string) {
    setSaid((s) => ({ n: s.n + 1, text }));
    if (aloud) speak(text);
  }
  // Somebody answers a raised hand.
  const answered = useEffectEvent(() => say(`Message from ${clips.sam.name}: Yes, go ahead`));
  useEffect(() => {
    if (!hand) return;
    const timer = window.setTimeout(answered, 2200);
    return () => window.clearTimeout(timer);
  }, [hand]);

  const tools = [
    {
      label: mic ? "Mute" : "Unmute",
      next: mic ? "Unmute" : "Mute",
      warn: !mic,
      press: () => setMic(!mic),
    },
    {
      label: cam ? "Stop video" : "Start video",
      next: cam ? "Start video" : "Stop video",
      warn: !cam,
      press: () => setCam(!cam),
    },
    {
      label: hand ? "Lower hand" : "Raise hand",
      next: hand ? "Raise hand" : "Lower hand",
      warn: false,
      press: () => setHand(!hand),
    },
  ];

  return (
    <figure className="heard" data-view={view}>
      <div className="views-bar">
        <div role="group" aria-label="How to use this call" className="views-switch heard-switch">
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              onClick={() => setView(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
        {view === "closed" ? null : <PauseButton />}
      </div>
      <div className="heard-call">
        <div className="heard-people">
          <div className="heard-person">
            {view === "closed" ? null : <AutoVideo clip={clips.sam} />}
            <span className="stage-name">{clips.sam.name}</span>
          </div>
          <div className="heard-person">
            {view === "closed" ? null : cam ? <You waving={hand} /> : null}
            <span className="stage-name">{mic ? "You" : "You, muted"}</span>
          </div>
        </div>
        {/* A person with a screen reader hears this from their own. */}
        <p className="heard-said" aria-hidden="true">
          <span key={said.n}>{said.text}</span>
        </p>
        <div className="heard-tools">
          {tools.map((t, i) => (
            <button
              key={i}
              type="button"
              data-warn={t.warn || undefined}
              onFocus={() => say(`${t.label}, button`)}
              onClick={() => {
                t.press();
                say(`${t.next}, button`);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <figcaption>
        <span>
          A sample. The line in the middle is what a screen reader says on a real call, give or take
          a word. <span className="heard-keys">Try Tab and Enter instead of the mouse.</span>
        </span>
        {canSpeak ? (
          <button
            type="button"
            className="stage-tool whitespace-nowrap"
            onClick={() => {
              setAloud(!aloud);
              if (aloud) window.speechSynthesis.cancel();
              else speak(said.text);
            }}
          >
            {aloud ? "Stop reading aloud" : "Read it aloud"}
          </button>
        ) : null}
      </figcaption>
    </figure>
  );
}
