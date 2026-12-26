# Admin requirements (Connect Admin)

> Status: draft for owner review (Phase 00). Built in Phase 06 (core) and Phase 17 (monitoring, cost, reports).

## 1. Purpose

Connect Admin is a private console for the platform owner and authorized staff to operate Connect: understand growth, support users, keep systems healthy and secure, manage costs, and meet legal obligations. It is **not** a tool for viewing users' private communications or content.

## 2. Access requirements

| ID | Requirement |
| --- | --- |
| ADM-AC-01 | Separate staff accounts from product accounts |
| ADM-AC-02 | Mandatory MFA; passkeys or hardware security keys for Owner and Administrator |
| ADM-AC-03 | Role-based access control per `USER_ROLES.md` section 3, enforced server-side |
| ADM-AC-04 | Short admin session lifetime (for example 8 hours absolute, 30 minutes idle) with re-authentication for sensitive actions |
| ADM-AC-05 | Admin reachable only on a separate path or subdomain, with optional IP allowlist |
| ADM-AC-06 | Every admin read of a user record and every write is audit-logged |
| ADM-AC-07 | No content access: the console exposes no endpoint that returns meeting media, recordings, messages, board content, files or submissions |
| ADM-AC-08 | Staff invitations expire; staff removal revokes sessions immediately |

## 3. Modules

Priority: P0 for private beta, P1 for public launch, P2 later.

### 3.1 Overview (P0)
Total users, new signups (today, 7 days, 30 days), active users (daily and monthly), live meetings now, system health status. All numbers real; any sample data labelled "Sample data".

### 3.2 User directory (P0)
- Search by name, email, ID. Filter by status, verification, signup date, last active.
- Columns: name, email, registered at, verification status, account status, last sign-in.
- User detail: profile metadata, account status history, session list (device class, approximate location from IP at country level, times), owned classes count, storage used, reports involving the user, policy acceptance history.
- Not shown: content of meetings, messages, boards, files, submissions, grades.

### 3.3 Signup analytics (P0)
Registrations per day, week, month; verification rate; signup method (email vs Google); referral source (UTM or referrer domain, only if disclosed); funnel from signup to first meeting or class.

### 3.4 Registration notifications (P0)
Owner preference: off, instant email per signup, or daily digest. Contains name and email only, and links to the user in Admin. Disclosed in the privacy policy.

### 3.5 User activity (P1)
Last login, session history, feature usage counts per user (meetings hosted, classes, boards). Aggregated product usage trends.

### 3.6 Meeting operations (P0)
Live meetings list: meeting ID, host (ID and name), participant count, duration, region, connection quality aggregates. Ability to end a meeting in an emergency (audit-logged with reason). No viewing or joining of meetings from Admin.

### 3.7 Classroom operations (P1)
Counts of classrooms, teachers, students, assignments, submissions; growth over time. No content.

### 3.8 Infrastructure (P0 basic, P1 full)
CPU, memory, bandwidth, database health, queue depth, LiveKit node health, collab server connections, error rates. Embedded or linked Grafana dashboards. Status page management.

### 3.9 Storage (P1)
Total storage by type (files, recordings, boards), top consumers by user ID and size, quota breaches, retention sweep results.

### 3.10 Security (P0)
Failed logins, lockouts, rate-limit hits, suspicious sign-ins (new country, impossible travel), MFA changes, admin access anomalies, security incidents log.

### 3.11 Account management (P0)
Suspend (reason required), reactivate, force sign-out, resend verification, trigger password reset email, mark for deletion. Owner approval required for permanent deletion outside the user-initiated flow.

### 3.12 Support (P1)
Ticket inbox from Contact and in-app help: status, assignee, priority, internal notes, replies by email. Link ticket to user. Abuse reports queue for trust and safety with decisions recorded.

### 3.13 Audit logs (P0)
Append-only list of admin actions and security-sensitive events: actor, action, target, timestamp, IP, reason. Filterable, exportable by Owner and Auditor. Retained per `PRIVACY_REQUIREMENTS.md`.

### 3.14 Feature flags (P0)

> The page was removed in D-050 because no feature used a flag. The logic is kept.
Create, enable, disable, target by percentage or user list, with change history.

### 3.15 Email management (P1)
Templates for transactional email, send announcements to users who opted in, delivery and bounce status, suppression list.

### 3.16 Legal compliance (P0)
Policy versions (publish, schedule effective date, mark material), acceptance records and rates, data export and deletion requests with SLA tracking, recording consent records.

### 3.17 Cost management (P1)
Infrastructure spend by service (compute, media, bandwidth, storage, email) from provider billing exports or APIs, cost per active user, budget alerts.

### 3.18 Reports (P1)
Export aggregate analytics and authorized operational data as CSV. Exports containing personal data require Owner role, are logged, and expire.

### 3.19 Calls (P1)
Every call with its start, length, people and how it ended, trends, findings and one call minute by minute (D-100). Never content, never the names of the people in a call apart from the host, and no list or ranking of people.

## 4. Acceptance criteria (examples)

- An Administrator without Owner role cannot change staff roles (server returns 403, attempt logged).
- No Admin API route returns message bodies, board data, file contents or recording URLs (verified by automated test that enumerates admin routes).
- Suspending a user revokes all of their sessions within 60 seconds.
- Signup counts in Overview match the database count for the same period.
- Every action in 3.11 creates an audit entry with a non-empty reason.

## 5. Not in scope

- Reading private user content.
- "Log in as user" impersonation.
- Selling or sharing user data.
- Behavioural advertising profiles.
