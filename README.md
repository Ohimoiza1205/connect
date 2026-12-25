# Connect

Meetings, whiteboards and classes in one place. Free, in the browser.

![A call on Connect with six people drawing on one whiteboard](apps/web/public/media/app/board.webp)

## Products

| Product | What it does |
| --- | --- |
| **Meetings** | Video calls with a lobby, breakout rooms, screen sharing with drawing, captions on the device, recording to the computer, polls, notes and to-dos. Guests join from a link without an account. |
| **Whiteboard** | One board for a whole group. 12 ready-made lessons, practice questions, formulas, graphs with sliders, 24 diagrams, 16 templates, votes, slides and earlier versions. |
| **Classroom** | Classes, assignments, quizzes, grading on the work itself, a gradebook and lesson replay. |
| **Messages and calendar** | One-to-one messages and calls, voice messages, a week calendar, reminders and booking pages. |
| **Admin** | A private console for the owner: accounts, reports, operations and an audit log. It cannot open calls, messages or whiteboards. |

| Call | Lesson replay |
| --- | --- |
| ![Six people in a call](apps/web/public/media/app/call.webp) | ![A lesson played again, stroke by stroke](apps/web/public/media/app/replay.webp) |

What is built, and what is not: [`docs/FEATURE_MATRIX.md`](docs/FEATURE_MATRIX.md).

## Status

- In testing, not open to the public.
- An independent project, not yet a registered company.
- The policies are drafts until a lawyer has approved them.
- The name and the logo are provisional: trademark and domain have not been checked.

## Run it

Node 22.12 or newer and Docker. The full guide, with sign-in, calls and whiteboards, is [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md).

```
npm install
npm run services:up      # PostgreSQL, LiveKit and an email catcher
npm run dev              # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run check` | Format, lint, types and unit tests |
| `npm run check:full` | The same, with the library audit, the build and all browser tests |
| `npm run collab` | The whiteboard server |
| `npm run worker -w @connect/web` | Reminders and everything sent later |

## How it is built

| Part | Built with |
| --- | --- |
| [`apps/web`](apps/web) | Next.js 16, TypeScript, Tailwind CSS 4, Prisma and PostgreSQL, Better Auth |
| [`apps/collab`](apps/collab) | The whiteboard server: Yjs over WebSockets |
| [`packages/whiteboard-sync`](packages/whiteboard-sync) | Joins Excalidraw to Yjs |
| Calls | LiveKit |
| [`deploy`](deploy) | Docker Compose, Caddy, backups, updates that go back by themselves |

Tested with Vitest and Playwright, with accessibility checks (WCAG 2.2 AA) on every page.

## Documents

- **Product:** [requirements](docs/PRODUCT_REQUIREMENTS.md), [features](docs/FEATURE_MATRIX.md), [roadmap](docs/ROADMAP.md), [decisions](docs/DECISIONS.md)
- **Design:** [brand](docs/BRAND.md), [principles](docs/DESIGN_PRINCIPLES.md), [design system](docs/DESIGN_SYSTEM.md)
- **Engineering:** [architecture](docs/ARCHITECTURE.md), [development](docs/DEVELOPMENT.md), [quality report](docs/QUALITY_REPORT.md)
- **Security and privacy:** [security](docs/SECURITY.md), [review](docs/SECURITY_REVIEW.md), [privacy](docs/PRIVACY_REQUIREMENTS.md)
- **Going online:** [hosting plan](docs/HOSTING_PLAN.md), [go live](docs/GO_LIVE.md), [runbooks](docs/RUNBOOKS.md)

Working on it with Claude Code: start with [`CLAUDE.md`](CLAUDE.md).

## License

Not yet decided. All rights reserved until one is chosen.
