# Connect

**Bringing people together.** Meet. Teach. Learn. Collaborate.

> The name "Connect", the tagline, the logo and the blue accent are provisional. Trademark and domain availability have not been checked. See `docs/LEGAL_REQUIREMENTS.md` and `docs/DECISIONS.md`.

Connect is a unified communications, education and collaboration platform. It brings video meetings, classrooms, assignments and real-time whiteboards together in one simple application, backed by a private administrative console for platform operations.

## Status

| Item | Status |
| --- | --- |
| Current phase | Phase 06 Connect Admin complete, awaiting review. Next: Phase 07 (dashboard and meeting management) |
| Application code | Public website, passwordless accounts (email code, optional Google), age gate with parent approval, Home and Settings, the Connect Admin staff console, permission rules and tests. No meetings, classes or whiteboards yet. |
| Deployments | None |
| Legal entity | Not incorporated. No legal claims should be made. |

## Product areas

| Area | What it does |
| --- | --- |
| **Connect Meet** | Video and audio meetings, screen sharing, scheduling, chat, recording, host controls |
| **Connect Classroom** | Classes, students, announcements, materials, assignments, submissions, grading |
| **Connect Whiteboard** | Real-time collaborative whiteboards with pen, stylus, shapes, text, PDF annotation |
| **Connect Admin** | Private owner and staff console for users, operations, security, support and compliance |

Users experience these as one application, not four products.

## Technology

In use now (D-018): Next.js 16 and TypeScript, Tailwind CSS 4, zod, Vitest, Playwright with axe-core, GitHub Actions, Docker Compose for PostgreSQL, Valkey and Mailpit.

Planned in later phases: Better Auth (D-007), Prisma, LiveKit for real-time media, Excalidraw with Yjs for whiteboards (D-017), S3-compatible object storage, OpenTelemetry. Rationale and trade-offs are in `docs/ARCHITECTURE.md`.

## Getting started

Requires Node 24 and npm. Full Windows guide: `docs/DEVELOPMENT.md`.

```
npm install
npm run dev        # http://localhost:3000
npm run check      # format, lint, typecheck, unit tests
```

## Documentation

Start with `CLAUDE.md`, then read in this order:

1. `docs/COMPANY_OVERVIEW.md`
2. `docs/PRODUCT_REQUIREMENTS.md`
3. `docs/FEATURE_MATRIX.md`
4. `docs/USER_ROLES.md` and `docs/USER_FLOWS.md`
5. `docs/DESIGN_PRINCIPLES.md`, `docs/BRAND.md`, `docs/DESIGN_SYSTEM.md`, `docs/UX_SCREENS.md` and `design/`
6. `docs/ARCHITECTURE.md` and `docs/INFRASTRUCTURE.md`
7. `docs/ADMIN_REQUIREMENTS.md`
8. `docs/SECURITY.md`, `docs/PRIVACY_REQUIREMENTS.md`, `docs/LEGAL_REQUIREMENTS.md`
9. `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/DEVELOPMENT_LOG.md`

## Getting started

There is nothing to run yet. Setup instructions will be added in Phase 03 (engineering architecture and repository setup).

## License

Not yet decided. All rights reserved until a license is chosen (see `docs/DECISIONS.md`, open decision D-OPEN-07).
