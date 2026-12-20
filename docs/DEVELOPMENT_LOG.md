# Development log

Chronological record of phase work. Newest entries at the bottom. Each entry: date, phase, summary, decisions, open items.

## 2026-12-20: Phase 00, company and product initialization

**Summary**
- No existing repository was present. Created the Phase 00 documentation set: `CLAUDE.md`, `README.md` and 15 documents in `docs/`.
- No application code written, no dependencies installed, no services created, nothing deployed.

**Key outcomes**
- Product scope, system boundaries, requirements with IDs and priorities, acceptance rules.
- Feature matrix mapping every feature to a phase.
- Contextual product roles and separate staff roles with a strict no-content-access rule for Admin.
- Proposed modular monolith architecture with LiveKit, a Yjs collaboration server and a worker.
- Stack review: proposed stack kept, except Auth.js replaced by Better Auth (D-007), and Excalidraw plus Yjs made subject to a Phase 03 spike (D-008).
- Security, privacy and legal requirements, including consent records, recording consent, data rights and children's privacy gating.
- Roadmap with exit criteria for Phases 00 to 20.

**Open items for owner**
- See `DECISIONS.md` open decisions D-OPEN-01 to D-OPEN-13. Most important before Phase 01: name and trademark check (D-OPEN-01). Before Phase 03: repository hosting (D-OPEN-13).

**Next**
- Phase 01, branding and visual identity, after owner review.

## 2026-12-20: Phase 00 review, owner decisions

- Owner kept the name Connect (D-010), chose a free-tier, free-first model with a possible non-restrictive Pro plan (D-011), set the minimum age at 12 (D-012), and asked for a private GitHub repository cloned locally (D-013).
- Docs updated: company overview, product requirements (ACC-11, new ACC-12), feature matrix, privacy requirements, infrastructure, README, CLAUDE.md.
- Phase 01 started.

## 2026-12-20: Phase 01, branding and visual identity (proposal)

- Added `docs/BRAND.md` and three original logo options in `brand/logo/` (light and dark), with a preview in `brand/logo-options-preview.png`.
- Informal name check: "Connect" conflicts with Adobe Connect, GoTo Connect and McGraw Hill Connect in the same categories. Low risk for private use; plain-word trademark unlikely to register. Formal search needed before public launch.
- Domain availability checked: connect.study, joinconnect.org, connectmeet.org, connectroom.app and others available; nothing bought.
- Colour palette for light and dark themes with calculated WCAG contrast ratios; Inter typeface; voice and tone guide.
- Waiting on owner: logo choice, palette and type confirmation, domain decision.

## 2026-12-20: Phase 01 closed

- Owner chose logo A (Ring). Produced final outlined logo files, dark and single-colour versions, app icon and favicon in `brand/logo/`; moved other options to `brand/logo/options/`.
- Recorded D-014. Phase 02 started.

## 2026-12-20: Phase 02, UX flows and design system (proposal)

- Added `design/tokens.json` (all colour pairs contrast-checked), `docs/DESIGN_SYSTEM.md` (foundations, layout, components, required states, responsive rules, meeting shortcuts, accessibility checklist) and `docs/UX_SCREENS.md` (25-screen inventory mapped to flows, key screen specs).
- Built 9 static mockups (the sign-up mockup was later replaced by the prototype, see below) in `design/mockups/` (Home desktop and phone, pre-join, meeting, teaching on a whiteboard, class stream, student assignment, admin overview) with screenshots and an overview sheet. All labelled as mockups with sample data.
- Recorded D-015. Waiting on owner review before Phase 03.

## 2026-12-20: Phase 02 revision, seamless sign-in (D-016)

- Owner asked for a seamless sign-up and UI, with two reference videos (a 6-digit code verification flow and a polished travel app sign-in).
- Replaced the password sign-up with one passwordless flow (Google or email code) and built a clickable, animated prototype in `design/prototype/signup.html` with desktop and phone screenshots.
- Updated motion rules, design system (code input, logo loader, step transitions), flows F1 and F2, screens S1 to S4, requirements ACC-01, 03, 04, and security SEC-07. Removed the old static sign-up mockup.
