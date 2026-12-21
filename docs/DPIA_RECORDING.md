# Data protection impact assessment: recording, captions and transcripts

> **Draft, pending legal review.** Written by engineering in Phase 15 (D-035) to meet PRIV-16. A qualified privacy lawyer must review it before any launch. It is not legal advice.

## 1. What the processing is

| Feature | What happens | Where data lives |
| --- | --- | --- |
| Local recording (REC-01) | A host or co-host records the call tab and everyone's sound in their own browser. | A video file on the recorder's computer. Never uploaded to Connect. |
| Recording notice (REC-03) | Connect records who started recording, in which meeting, and when it started and stopped (`meeting_recording`). Everyone in every room is told at once; people joining are told before they join. | Connect database (metadata only), kept with meeting details (12 months). |
| Live captions (REC-04) | Each speaker's browser turns their own speech into text on their device (`processLocally`), then sends the text to the people in the call over the media server's data channel. | Shown on screen for a few seconds. Not stored by Connect. |
| Transcript (REC-05) | While someone records and has captions on, the caption lines they receive are saved as a text file next to the recording. | The recorder's computer only. |
| Cloud recording (REC-02), playback in Connect (REC-06) | **Not built.** Needs object storage and a recording service (LiveKit Egress) chosen at launch. | n/a |

## 2. Necessity and proportionality

- Recording is off by default and only hosts and co-hosts can start it. Guests and participants cannot.
- Local recording avoids Connect holding any recorded media, which removes storage, breach and retention risk for the largest kind of data.
- On-device captions avoid sending speech audio to any third party (browser makers' cloud speech services are not used). Browsers without on-device recognition do not caption their speaker.
- The metadata kept (who, which meeting, when) is the minimum needed to show the notice and to answer "who recorded this meeting?" later.

## 3. Risks and measures

| Risk | Likelihood | Severity | Measures |
| --- | --- | --- | --- |
| People recorded without knowing | Medium | High | Notice for everyone in every room, before joining, a permanent "Recording" label, and a Leave button in the notice. The server announces before the browser records a single frame. Terms and Acceptable Use make the host responsible for consent where law requires it. |
| Recording of children in classes | Medium | High | Only teachers (co-hosts) and the host can record. Schools must set their own rules; FERPA and local law review needed (lawyer). Consider a per-class "recording off" switch before school pilots. |
| Someone records with other software (screen recorder, phone) | High | Medium | Cannot be prevented by any web app. Acceptable Use forbids it without consent; reports go to Trust and Safety. |
| Recording file shared beyond the meeting | Medium | High | The file belongs to the recorder; Terms make them responsible. Connect never hosts it, so there is no public link to leak. |
| Captions reveal speech to people who should not hear it | Low | Low | Captions go only to people already in the same room, who can hear the speech anyway. |
| Inaccurate captions or transcripts | High | Low | Transcripts say "made automatically and may contain mistakes". |
| Notice left on after a crash | Medium | Low | Closing the page sends a stop; the jobs tick clears notices older than 12 hours. |

## 4. Open items for the lawyer

1. Is the notice plus Leave button enough in all-party-consent places (for example California, Illinois, Germany)? Should joiners click "I agree" instead?
2. School use: FERPA, COPPA (users aged 12), and parental notice for recorded classes.
3. Whether the `meeting_recording` metadata needs its own retention period.
4. Wording of the in-meeting notice (drafted in `apps/web/src/components/call/in-call.tsx`).
