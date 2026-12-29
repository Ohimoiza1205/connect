# Security and privacy review (Phase 16)

> Status: internal engineering review, 2026-12-21. Not an audit, not a certification, and not legal advice. Connect holds no security certifications.

This review checks the built product against `SECURITY.md` (SEC-xx) and `PRIVACY_REQUIREMENTS.md` (PRIV-xx). "Owner" means a task only the owner (or their lawyer or hosting provider) can do.

## Privacy requirements

| ID | Status | Where or what is left |
| --- | --- | --- |
| PRIV-01 | Built (draft) | Privacy policy 0.14 draft at `/legal/privacy`. Owner: lawyer review before real users. |
| PRIV-02 | Built | `consent_record` at sign-up; Phase 16 adds the policy change flow (`/policy-update`) that asks for agreement again when a version marked `reacceptFrom` is newer than what the person accepted. |
| PRIV-03 | Built | Settings, Privacy, "Download my data": a zip with JSON, boards as `.excalidraw` files and original uploads. Fresh sign-in needed, one download per 10 minutes, audited (`data_exported`). |
| PRIV-04 | Built | Delete account with a 30-day grace period, then erased by the jobs tick (`account_erased`). Classes pass to a co-teacher when there is one. |
| PRIV-05 | Built | Profile settings (Phase 05). |
| PRIV-06 | Partial | Self-service download and deletion answer most requests at once. Admin, Legal shows download and erasure counts. Requests that arrive by email are tracked by the owner by hand for now. |
| PRIV-07 | Built | Recording notices and records (Phase 15, D-035). |
| PRIV-08 | Built | Essential cookies only. Visits to public pages are counted without cookies (D-103). |
| PRIV-09 | Built (draft) | Sub-processor page; lists providers as "to be chosen" until hosting exists. |
| PRIV-10 | Owner | Data processing agreements, once providers are picked. |
| PRIV-11 | Owner | Cross-border transfer mechanisms, with counsel. |
| PRIV-12 | Built | Audit events keep a truncated IP prefix only (`src/server/ip.ts`). |
| PRIV-13 | Built | Retention job (`src/server/privacy/retention.ts`), hourly via the jobs tick. Periods are in the privacy policy. |
| PRIV-14 | Built | Disclosed in the privacy policy (Phase 06). |
| PRIV-15 | Built | Admin content boundary test (`content-boundary.test.ts`). |
| PRIV-16 | Draft | `DPIA_RECORDING.md` covers recording and captions. Owner: a DPIA for classrooms with minors, with counsel. |

## Security requirements

| ID | Status | Notes |
| --- | --- | --- |
| SEC-01 | Not applicable | No passwords: sign-in is by email code or Google (D-016). |
| SEC-02 | Built | Better Auth cookies, HttpOnly, SameSite=Lax, Secure in production; sessions revocable in Settings. Pausing an account also ends its calls and whiteboards at once (D-046). |
| SEC-03 | Built | Limits counted in Postgres before the work is done (`src/server/rate.ts`), for each address and network: sign-in codes, Admin codes, passcodes, invitations by recipient, new items (D-046). |
| SEC-04 | Built | Sign-in, Admin sign-in and starting a conversation by email give the same answer whether or not an account exists. |
| SEC-05 | Partial | Staff: email code plus authenticator app (TOTP). Users: optional MFA (ACC-07) not built. Staff passkeys deferred (D-036). |
| SEC-06 | Ready | Google sign-in tested with a stand-in; hidden until the owner creates an OAuth client. Unconfirmed Google addresses are refused and Google's keys are not stored (D-091). |
| SEC-07 | Built | 6 digits, 10 minutes, 5 tries. Stored encrypted; asking again repeats the same code while it lasts (D-046). |
| SEC-10 | Built | Server-side checks in every action and route; policy module and per-feature access functions. API routes refuse paused and unfinished accounts (`getActiveSession`). |
| SEC-11 | Built | LiveKit tokens per room with publish sources; board tokens per board. Open connections are compared with the database every minute and closed when access has gone (D-046). |
| SEC-12 | Launch | Files are in Postgres behind an access check today; object storage with signed URLs comes with hosting. |
| SEC-20 | Launch | HSTS header in production builds; TLS and preload need the domain and host. |
| SEC-21 | Built | DTLS-SRTP; E2EE evaluated and off (D-034). |
| SEC-22 | Launch | Provider encryption at rest, chosen with hosting. |
| SEC-23 | Built | TOTP secrets sealed with AES-GCM (`src/server/seal.ts`). |
| SEC-30 | Built | Nonce CSP on every page, plus content type, referrer and permissions headers. |
| SEC-31 | Built | Zod at every action and route boundary; request bodies are cut off at a limit while reading (`src/server/body.ts`). |
| SEC-32 | Built | Size limits, type checks, quotas, and a ClamAV scan before a file is stored (D-080). Profile photos are made again from their pixels (D-092). Pictures placed on whiteboards are not scanned: they are only ever drawn, never handed out as files. |
| SEC-33 | Built | Server-only modules and env checks. |
| SEC-34 | Built | CI runs `npm audit` and a secret scan. Today: 4 low-severity advisories in production dependencies, none fixable without a major upgrade. |
| SEC-40 | Built | Audit events for sign-ins, admin actions, role changes, data downloads, deletions, erasures and policy agreements. |
| SEC-41 | Built | No tokens or contents in audit metadata; truncated IPs. |
| SEC-42 | Built (Phase 17) | Alerts for failed Admin sign-ins, Admin sign-ins from new networks, mass data downloads and sign-up spikes, emailed to the owner (D-038). |
| SEC-50 to SEC-53 | Owner, at launch | Production access, backups, secret rotation and environment isolation need real hosting. |

## Second review, 2026-12-23

Four reviewers attacked a local copy. What they found and what changed is in `AUTONOMOUS_LOG.md` (Security, round 1) and D-046; `e2e/hardening.spec.ts` replays the attacks on every change. This was an internal review: an outside penetration test is still an owner task before launch.

## Owner tasks from this review

1. Lawyer review of the privacy policy, terms and DPIA drafts; a DPIA for minors in classrooms.
2. Pick hosting, then sign DPAs, set encryption at rest, backups, TLS and HSTS preload.
3. Nothing for malware scanning any more: it starts with the server (D-080).
