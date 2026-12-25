# Design principles

> Status: draft for owner review (Phase 00). The visual identity (logo, colour palette, typography) is defined in Phase 01 and the design system in Phase 02. This document sets the rules those phases must follow.

## Core idea

**Sophisticated infrastructure, simple user experience.** A person should be able to start teaching or talking within seconds, without reading anything.

## Principles

### 1. Purpose over decoration
Every element earns its place by helping someone do something. No decorative cards, illustrations for their own sake, hero banners inside the app, or statistics that users did not ask for.

### 2. Calm and quiet, but alive
Neutral surfaces, one accent colour used sparingly for primary actions and focus. No gradients, glows, glassmorphism or heavy shadows.

### 2a. Seamless motion (owner direction, D-016)
Moving from one step to the next should feel continuous, never like a page reload. Steps slide and fade into each other (about 300 ms), waiting moments use the Connect logo as a branded loader (the ring turning with the dot in its gap), and finishing a flow closes the ring with a check before the next screen fades in. Small interactions (pressing a button, filling a code box) get a quick, subtle response (100 to 160 ms). Motion always carries meaning (where you are going, that something is happening, that it worked), never decoration. Everything respects reduced-motion settings, where transitions become instant.

### 3. Familiar, not copied
People already know how Google Meet, Zoom and Google Classroom work. Use familiar patterns (bottom control bar in calls, stream and classwork in classes), but with Connect's own visual identity, icons, names and layouts.

### 4. Content first
In a meeting, people and the shared content fill the screen. In a whiteboard, the canvas fills the screen and tools stay at the edge. In a class, the work is the focus.

### 5. Restrained type and shape
- Body text 14 to 16 px; headings modest. No oversized display type inside the app.
- Buttons are pills; everything else keeps one scale of corners (6, 10, 14, 20 px, D-095). No pills for things that cannot be pressed.
- Spacing on a consistent scale (4 px base).

### 6. Density where it helps
Lists, tables, the gradebook and the admin console can be dense. Home, pre-join and meeting screens are spacious.

### 7. Clear states
Every view has designed loading, empty, error and offline states. Empty states tell users what to do next in one sentence and one button, without illustrations.

### 8. Honest UI
- Nothing looks clickable that is not.
- Features that are not ready do not appear, or are clearly marked.
- Sample or illustrative data is always labelled as such.
- No dark patterns: no pre-ticked consent boxes, no confirm-shaming, no hidden unsubscribe.

### 9. Accessible by default
WCAG 2.2 AA minimum. Text contrast 4.5:1, UI contrast 3:1. Visible focus rings. All actions available by keyboard. Meeting controls have keyboard shortcuts and screen reader labels. Touch targets at least 44 by 44 px on touch devices.

### 10. Works on real devices
Designed for mid-range laptops, school Chromebooks, tablets with styluses and phones on unstable networks. Light by default; dark is a choice in Settings.

### 11. The product is the picture (D-095)
Connect is shown, not described. The website shows the running app and real people, never drawings of either. A heading names the thing in one to five words, without a full stop. A page says each thing once. American spelling in everything a person reads.

## Home screen rules

The signed-in Home shows only (D-045):

- The date, and the next meeting with one button.
- **New meeting**, **Schedule** and a box to join by link or code.
- What needs the person: work due (students), work to grade (teachers), unread messages.
- Today and tomorrow, as a line with a dot for "now".
- People to call, and recent whiteboards.

Left navigation: Home, Messages, Meetings, Calendar, Classes, Whiteboards. Settings and sign out in the account menu. On phones: Home, Messages, Classes, Meetings and More.

Not allowed on Home: usage statistics, marketing, upgrade prompts, feature tours that block the screen, news feeds.

## Meeting screen rules

- Bottom control bar, centred primary controls, leave button visually distinct.
- Participants and chat in a right-side panel that does not cover video on desktop.
- Recording, captions and locked states are always visible.
- Connection problems shown as a small, plain-language notice.

## Whiteboard rules

- Toolbar with pen, highlighter, eraser, shapes, text, select, undo, redo.
- Pen colours limited to a well-chosen, accessible palette by default.
- Stylus input distinguished from touch (touch pans, stylus draws, configurable).
- Zoom, pan and pages controls in a corner.

## Admin console rules

The admin console may show charts and metrics because that is its job, but the same restraint applies: plain tables, clear numbers, honest labels, no decorative dashboards. Sample data is always labelled "Sample data".

## Writing style

- Short, plain sentences. Address the user as "you".
- Buttons say what they do: "Join now", "Turn in", "Admit".
- Errors say what happened and what to do next.
- No em dashes anywhere in product copy or documentation.
- Sentence case for labels and headings.

## Things we avoid

Generic AI-styled interfaces, card grids for everything, gradient buttons, oversized hero text in the app, giant border radii, emoji as UI, confetti, long or bouncy celebratory animations for routine actions, upgrade buttons, and placeholder lorem ipsum in shipped screens.
