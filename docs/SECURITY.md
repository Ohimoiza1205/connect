# Security

> Status: draft for owner review (Phase 00). Applies from Phase 03 onward to every phase. Baseline: OWASP ASVS level 2 and OWASP Top 10.

## 1. Principles

1. Secure by default, least privilege, defence in depth.
2. Every request authorized on the server.
3. Minimal data: if we do not store it, it cannot leak.
4. Assume breach: limit blast radius, log, detect, respond.
5. No security claims we cannot back up (no "military-grade encryption", no unearned certifications).

## 2. Assets

| Asset | Sensitivity |
| --- | --- |
| Account credentials, sessions, MFA secrets | Critical |
| Staff accounts and admin console | Critical |
| Private content: meeting media, recordings, chat, messages, boards, files, submissions, grades | High |
| Personal data: names, emails, IP addresses, activity | High |
| Data about minors (if ever allowed) | Very high |
| Infrastructure secrets and keys | Critical |
| Audit logs | High (integrity) |

## 3. Threat model summary

| Threat | Example | Controls |
| --- | --- | --- |
| Account takeover | Credential stuffing, phishing | Breached-password checks, rate limiting, optional MFA, new-device alerts, secure reset flow |
| Meeting intrusion ("zoombombing") | Guessable links, uninvited joins | Unguessable meeting IDs, waiting rooms on by default for scheduled meetings, lock, remove, guest admission, short-lived media tokens |
| Broken access control | Student views another's submission | Central policy module, resource-level checks, automated permission matrix tests |
| Injection and XSS | Malicious chat or board text | Parameterised queries (Prisma), React escaping, strict Content Security Policy, sanitise rich text and SVG exports |
| Malicious uploads | Malware in assignment files | Type and size checks, malware scanning before availability, serve from separate domain with `Content-Disposition: attachment` where appropriate |
| CSRF | Forged state change | SameSite cookies, CSRF tokens for form posts, origin checks |
| SSRF | URL import features | Allowlist, block private IP ranges |
| Admin abuse or compromise | Insider or stolen staff credentials | Separate staff accounts, phishing-resistant MFA, RBAC, audit logs, no content access |
| Abuse and harassment | Spam, explicit content in class | Report and block, moderation tools, rate limits, community guidelines |
| Denial of service | Join floods, upload floods | Rate limits, CDN and WAF, autoscaling limits, cost alerts |
| Supply chain | Compromised npm package | Lockfiles, Dependabot or Renovate, `npm audit` in CI, minimal dependencies, review new deps |
| Secret leakage | Keys in repo | Secret scanning in CI, environment-based secrets, rotation |

## 4. Requirements

### Authentication
- SEC-01 Passwords hashed with Argon2id or scrypt (library default if strong). Minimum length 10, breached-password check (k-anonymity API), no composition rules.
- SEC-02 Sessions in secure, HttpOnly, SameSite=Lax cookies; rotation on sign-in and privilege change; server-side revocation.
- SEC-03 Rate limits and progressive delays on sign-in, reset, verification and MFA endpoints.
- SEC-04 Generic responses on sign-in and reset to avoid account enumeration.
- SEC-05 Optional TOTP and passkeys for users (P1); mandatory phishing-resistant MFA for staff.
- SEC-06 Google OAuth with PKCE and state; only verified Google emails link to existing accounts.
- SEC-07 Email sign-in codes: 6 digits from a secure random source, stored hashed, valid 10 minutes, single use, invalidated after 5 wrong attempts, resend limited (30 s apart, 5 per hour per email and per IP). Responses never reveal whether an account exists.

### Authorization
- SEC-10 All access checks server-side through one policy module.
- SEC-11 LiveKit and collab tokens are short-lived (minutes), scoped to one room or board and one permission set.
- SEC-12 Object storage is private; downloads via short-lived signed URLs after an authorization check.

### Transport and data protection
- SEC-20 TLS 1.2+ everywhere, HSTS with preload once domain is final.
- SEC-21 WebRTC media encrypted in transit (DTLS-SRTP, mandatory in WebRTC). Note: with an SFU, the server can access decrypted media. End-to-end encryption (LiveKit supports E2EE via insertable streams) is evaluated in Phase 14 for small meetings, with trade-offs for recording and captions. Do not claim "end-to-end encrypted" unless it is on.
- SEC-22 Encryption at rest for database, backups and object storage (provider-managed keys at minimum).
- SEC-23 Sensitive fields (MFA secrets) encrypted at application level.

### Application security
- SEC-30 Strict CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` limiting camera and mic to our origin.
- SEC-31 Input validation with Zod at every boundary.
- SEC-32 File uploads: size limits, MIME sniffing, malware scan (ClamAV or provider), quarantine until clean.
- SEC-33 No secrets in client bundles; environment variable checks at build.
- SEC-34 Dependency scanning and secret scanning in CI; block merges on critical findings.

### Logging and monitoring
- SEC-40 Security events logged: sign-ins, failures, MFA changes, password changes, role changes, admin actions, data exports, deletions.
- SEC-41 Logs exclude passwords, tokens, message contents and full IPs where not needed (hash or truncate).
- SEC-42 Alerts for spikes in failed logins, admin sign-ins from new locations, mass data export.

### Operations
- SEC-50 Production access limited to owner and operations engineers, through SSO and MFA.
- SEC-51 Backups encrypted, restore tested quarterly.
- SEC-52 Secrets rotated on staff departure and at least annually.
- SEC-53 Environments isolated; production data never copied to development.

## 5. Incident response (outline)

1. Detect (alerts, reports to a security contact address).
2. Triage severity (Sev 1 data breach or full outage to Sev 4 minor).
3. Contain, eradicate, recover.
4. Notify: users and regulators within legal deadlines where personal data is affected (for example 72 hours to the supervisory authority under GDPR where applicable). Legal advice required.
5. Post-incident review, recorded in `DEVELOPMENT_LOG.md` (without sensitive details) and an internal incident record.

A `security.txt` and responsible disclosure page are added with the website in Phase 04.

## 6. Security work by phase

| Phase | Security deliverable |
| --- | --- |
| 03 | CI security scanning, secrets handling, CSP baseline, policy module skeleton |
| 05 | Hardened auth, rate limits, session management, audit events |
| 06 | Staff MFA, RBAC, audit log, admin route tests |
| 08 | Media token issuance, meeting protection defaults |
| 09 | Collab server auth and read-only enforcement |
| 11 to 13 | Permission matrix tests, upload scanning, report and block |
| 15 | Recording consent and access controls |
| 16 | Full review, data export and deletion, retention automation |
| 18 | External penetration test before public launch (recommended) |
