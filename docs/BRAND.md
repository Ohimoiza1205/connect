# Brand and visual identity (Phase 01)

> Status: **approved** (D-014). Final logo files are in `brand/logo/` (preview: `brand/logo-final-preview.png`). The rejected options are kept in `brand/logo/options/` for reference.

## 1. Name

**Connect** (kept by owner decision D-010). Written in lowercase in the wordmark ("connect") and in title case in sentences ("Connect", "Connect Meet", "Connect Classroom", "Connect Whiteboard").

### Name and trademark risk (checked 2026-12-20, informal, not legal advice)

"Connect" is a very common word in software, and several established products already use it in the same space:

| Existing product | Area | Why it matters |
| --- | --- | --- |
| Adobe Connect | Web conferencing, virtual classrooms | Same category as Connect Meet and Classroom |
| GoTo Connect | Business phone and meetings, marketed to education | Same category |
| McGraw Hill Connect | Education and assignments | Same category as Connect Classroom |
| Many "...Connect" marks (for example Connect For Education, CappexConnect) | Education | Crowded register |

What this means:
- For private use with family, friends and students, the risk is low.
- A **plain "Connect" trademark is unlikely to be registrable** and could draw objections if Connect grows publicly. The logo mark, the full lockup and a distinctive domain are what can be protected.
- Before any public launch, the owner should run a formal trademark search in the target countries (for example USPTO, UK IPO, EUIPO, Nigeria's trademark registry) or ask a trademark attorney.
- Fallback names to keep in reserve (not checked): Connect Commons, Kinroom, Gatherly Class, Tandem Room.

### Domains (registry check on 2026-12-20, availability only, prices not checked, may be premium)

| Domain | Available |
| --- | --- |
| connect.app, getconnect.app, joinconnect.app, useconnect.app, connectmeet.app, connecthq.app | No |
| **connect.study** | Yes |
| **joinconnect.org** | Yes |
| connectmeet.org | Yes |
| connectroom.app | Yes |
| connectspace.app, connectclass.app, connectboard.app | Yes |

Recommendation: **connect.study** fits the education focus and is short. **joinconnect.org** fits the non-commercial spirit and the "join" action. Following the free-tier rule (D-011), Connect can run on a free subdomain from the hosting provider until the owner decides to buy a domain. Buying a domain is an owner decision and has not been done.

## 2. Logo

**Chosen: option A, Ring** (D-014). Final files, wordmark converted to outlines so no font is needed:

| File | Use |
| --- | --- |
| `connect-logo.svg` | Main logo on light backgrounds |
| `connect-logo-dark.svg` | On dark backgrounds |
| `connect-logo-mono-black.svg`, `connect-logo-mono-white.svg` | Single-colour use |
| `connect-mark.svg`, `connect-mark-dark.svg` | Mark alone (avatars, small spaces) |
| `connect-app-icon.svg` | App icon, home screen, social avatar |
| `favicon.svg` | Browser tab icon (heavier stroke for 16 px) |

The options that were considered:

Three original options. All are simple geometric shapes that work at 16 px (favicon) and in one colour.

| Option | File | Idea | Notes |
| --- | --- | --- | --- |
| **A. Ring (recommended)** | `mark-a-ring.svg`, `lockup-a-ring.svg` | An open circle shaped like a "c", with a dot stepping into the gap: someone joining the circle | Reads as "c" for Connect; distinctive; strong at small sizes; works as an app icon and a "join" visual cue |
| B. Overlap | `mark-b-overlap.svg`, `lockup-b-overlap.svg` | Two rings with a shared space filled in: people meeting in common ground | Clear meaning, but overlapping circles are common in logos (payment brands), so it is harder to protect and remember |
| C. Bridge | `mark-c-bridge.svg`, `lockup-c-bridge.svg` | Two dots joined by an arc: two people linked | Friendly, but can read as a headset or a person shape |

Each option has a light and dark (`-dark.svg`) version.

### Logo rules
- Clear space around the logo at least the height of the dot in option A.
- Minimum size: mark 16 px, lockup 96 px wide.
- Colours: blue mark with dark wordmark on light; light blue mark with light wordmark on dark; single-colour white or black allowed.
- Do not stretch, rotate, add gradients, shadows or outlines, or put the logo on busy photos.
- The wordmark is Inter SemiBold, already converted to outlines in the final files.

## 3. Colour

One accent colour (blue), calm neutrals, and a few status colours. Contrast ratios were calculated with the WCAG 2 formula. AA requires 4.5:1 for normal text and 3:1 for large text and UI parts.

### Light theme

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| `canvas` | #EEF1F6 | The frame around the page: menu and top bar (D-097) | |
| `bg` | #FFFFFF | Page background | |
| `surface` | #F3F5F9 | Panels | |
| `border` | #D0D6E0 | Dividers (decorative only) | 1.5:1 on bg, not for controls |
| `border-strong` | #828B9B | Input and control borders | 3.4:1 on bg, 3.0:1 on canvas, passes UI 3:1 |
| `text` | #0D1117 | Primary text | 18.9:1 on bg |
| `text-secondary` | #39414E | Secondary text | 10.3:1 on bg |
| `text-muted` | #596273 | Hints, timestamps | 6.1:1 on bg, 5.6:1 on surface |
| `accent` | #1D5BD6 | Primary buttons, links, focus | White text on it 6.0:1; as text 6.0:1 on bg, 5.5:1 on surface |
| `accent-hover` | #1747A6 | Hover, pressed | White text 8.4:1 |
| `accent-subtle` | #E8EFFD | Selected rows, highlights | Accent text on it 5.2:1 |
| `danger` / `recording` | #C8302A | Leave, delete, recording indicator | White text 5.4:1 |
| `success` | #1E7F4F | Confirmations | White text 5.0:1 |
| `warning` | #A35400 | Warnings | White text 5.5:1 |

### Dark theme

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| `canvas` | #0B0D11 | The frame around the page | |
| `bg` | #14171D | Page and meeting background | |
| `surface` | #1C2028 | Panels | |
| `border` | #343A46 | Dividers (decorative) | |
| `border-strong` | #737B8A | Controls | 4.2:1 on bg, 3.8:1 on surface |
| `text` | #E8EAED | Primary text | 14.9:1 on bg |
| `text-muted` | #A4AAB4 | Secondary text | 7.7:1 on bg |
| `accent` | #6B9BFF | Links, focus, primary buttons | 6.6:1 on bg, 6.0:1 on surface; dark text #0B1A33 on it 6.4:1 |
| `danger` | #F2726A | Danger text and icons | 6.3:1 on bg |
| `success` | #4CC38A | Success | 8.1:1 on bg |
| `warning` | #F0A848 | Warning | 8.9:1 on bg |

Meetings use the dark theme by default (it keeps attention on video), and the rest of the app follows the system setting.

### Colour rules
- Blue only for the main action on a screen, links, focus rings and selection. Never use it decoratively.
- Red only for leaving, destructive actions and recording.
- Status is never shown by colour alone; it always comes with an icon or text.
- No gradients.

### Whiteboard pen colours (default set)
Black #14171C, blue #1D5BD6, red #C8302A, green #1E7F4F, orange #A35400, purple #6B3FC4. All are readable on a white board. Highlighter colours are the same hues at 35% opacity.

## 4. Typography

| Role | Typeface | Why |
| --- | --- | --- |
| Headings, website and app | **Schibsted Grotesk** 700 (SIL Open Font License, free) | One voice for the website, the film and the app (D-081, D-097) |
| Interface and website text | **Inter** (SIL Open Font License, free) | Very readable on screens at small sizes, wide language support, tabular numbers for times and grades, free and self-hostable |
| Meeting codes, class codes | **JetBrains Mono** or system monospace (free) | Clearly tells apart 0/O and 1/l/I |

Scale (rem at 16 px base): 0.75 / 0.875 / 1 / 1.125 / 1.25 / 1.5 / 2. Body text 14 to 16 px. Weights: 400 regular, 500 medium for labels, 600 semibold for headings. No display sizes above 32 px inside the app. The website hero can use up to 48 px.

Line height 1.5 for body text, 1.25 for headings. Sentence case everywhere.

Inter is common, so Connect's look should come from the logo, restrained colour, spacing and careful copy rather than from an unusual typeface. If the owner wants a more distinctive look, IBM Plex Sans (also free, OFL) is the alternative.

## 5. Shape, spacing, icons

- Corner radius (D-097): buttons are pills, inputs 10 px, menus and small panels 14 px, cards and dialogs 20 px, small marks 6 px. All in rem.
- Spacing on a 4 px grid.
- Icons: Lucide (ISC licence, free), 20 px in the interface, 1.75 px stroke. Our own icons for Connect-specific ideas (class code, whiteboard page) are drawn in the same style.
- Shadows: only for floating things (menus, dialogs), very soft.
- No illustrations, in the app or on the website. The website shows recordings of the running app and photos of real people.

## 6. Voice and tone

Connect speaks like a kind, capable person helping a friend: plain, warm, brief.

| Do | Don't |
| --- | --- |
| "Join now" | "Let's get this party started!" |
| "Your camera is blocked. Click the camera icon in the address bar to allow it." | "Oops! Something went wrong." |
| "Ada wants to join" | "A new participant has requested admission to this session" |
| "Turned in. Ms Bello will see it now." | "Submission successful!!" |
| "Free for everyone." | "Unlock premium features" |

Rules:
- Short sentences. Say "you".
- Say what happened and what to do next.
- No jargon (no "SFU", "WebRTC", "instance" in user-facing text).
- No exclamation marks in errors. At most one in a welcome.
- No em dashes.
- Write for a parent or grandparent on a video call, and for a 12-year-old student. If either would not understand it, rewrite it.

## 7. Brand promises (website and product)

These are claims we are allowed to make once true:
- "Video meetings with a shared whiteboard." (D-099)
- "Free for everyone. No features behind a paywall."
- "We never sell your data or read your calls."

Not allowed until verified: certifications, "secure" superlatives, user counts, "end-to-end encrypted" (unless enabled), any claim about a company that does not yet legally exist.

## 8. Decisions needed from the owner

1. ~~Pick a logo option~~ Done: A, Ring (D-014).
2. Blue accent #1D5BD6 and Inter are adopted as the defaults; the owner can still change them during Phase 02 review.
3. Domain: buy one now (recommendation: connect.study or joinconnect.org) or stay on a free subdomain for now (recommended under D-011).
