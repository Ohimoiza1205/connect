# Connect

**Bringing people together.** Meet. Teach. Learn. Collaborate.

> The name "Connect", the tagline, the logo and the blue accent are provisional. Trademark and domain availability have not been checked. See `docs/LEGAL_REQUIREMENTS.md` and `docs/DECISIONS.md`.

Connect is a unified communications, education and collaboration platform. It brings video meetings, classrooms, assignments and real-time whiteboards together in one simple application, backed by a private administrative console for platform operations.

## Status

| Item | Status |
| --- | --- |
| Current phase | Phase 02 design system complete, awaiting review. Next: Phase 03 |
| Application code | None yet. Implementation starts in Phase 03. |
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

## Proposed technology (pending Phase 03 confirmation)

Next.js and TypeScript, Tailwind CSS with shadcn/ui, LiveKit for real-time media, Excalidraw with Yjs for whiteboards, PostgreSQL with Prisma, Auth.js, Redis, S3-compatible object storage, OpenTelemetry with Prometheus and Grafana, Docker, Vitest and Playwright, GitHub Actions. Rationale and trade-offs are in `docs/ARCHITECTURE.md`.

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
