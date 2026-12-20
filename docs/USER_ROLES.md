# User roles

> Status: draft for owner review (Phase 00).

Connect uses two separate role systems:

1. **Product roles,** which are contextual. A person can be a host in one meeting, a student in one class and a teacher in another.
2. **Platform staff roles,** which apply only inside Connect Admin and are granted explicitly.

There is no "teacher account" or "student account" type. Every person has one account; their role depends on the resource.

## 1. Account states

| State | Meaning |
| --- | --- |
| Guest | Not signed in. May join a meeting they are invited to if the host allows guests, and only after host admission. No persistent data except what the meeting needs. |
| Unverified | Registered, email not yet verified. Can join meetings; cannot create classrooms or send invitations. |
| Active | Verified, in good standing. |
| Suspended | Blocked by staff for a policy or security reason. Can sign in only to see the reason and appeal, or to export data and delete the account. |
| Pending deletion | Deletion requested, inside grace period. |
| Deleted | Personal data removed or anonymised per retention schedule. |

## 2. Product roles

### Meetings

| Capability | Host | Co-host | Participant | Guest |
| --- | --- | --- | --- | --- |
| Join | Yes | Yes | Yes | After admission |
| Admit from waiting room | Yes | Yes | No | No |
| Mute others, stop video, remove | Yes | Yes | No | No |
| Lock meeting | Yes | Yes | No | No |
| Assign co-hosts | Yes | No | No | No |
| Change participant permissions | Yes | Yes | No | No |
| Start or stop cloud recording | Yes | Yes (if allowed) | No | No |
| Share screen | Yes | Yes | If allowed | If allowed |
| Use whiteboard | Yes | Yes | If allowed | If allowed |
| Chat | Yes | Yes | If allowed | If allowed |
| End meeting for all | Yes | No | No | No |

Hosts **cannot** unmute others' microphones or turn on others' cameras. They can request it; the participant decides.

### Classrooms

| Capability | Owner teacher | Co-teacher | Student |
| --- | --- | --- | --- |
| Edit class details | Yes | Yes | No |
| Invite or remove members | Yes | Yes (not the owner) | No |
| Post announcements | Yes | Yes | If enabled |
| Comment | Yes | Yes | If enabled |
| Add materials | Yes | Yes | No |
| Create assignments | Yes | Yes | No |
| Grade and return work | Yes | Yes | No |
| See all students' submissions and grades | Yes | Yes | Own only |
| Start class meeting | Yes | Yes | No (can join) |
| Archive or delete class | Yes | No | No |
| Transfer ownership | Yes | No | No |
| Leave class | No (must transfer) | Yes | Yes |

### Whiteboards

| Capability | Owner | Editor | Viewer |
| --- | --- | --- | --- |
| View | Yes | Yes | Yes |
| Draw and edit | Yes | Yes | No |
| Share and change permissions | Yes | No | No |
| Restore versions | Yes | Yes | No |
| Export | Yes | Yes | If allowed |
| Delete | Yes | No | No |

In-meeting boards inherit meeting permissions: hosts are owners for the meeting's duration; participants are editors or viewers per host setting.

### Files

The uploader owns a file. Files attached to a class are visible to that class's members per class role. Files are never public by default.

## 3. Platform staff roles (Connect Admin)

All staff roles require MFA (phishing-resistant passkeys or security keys preferred) and every action is audit-logged. Staff accounts are separate from personal product accounts.

| Role | Purpose | Can | Cannot |
| --- | --- | --- | --- |
| **Owner** | Platform owner | Everything below, manage staff roles, change security settings, approve data deletions and exports | Read private content (meetings, messages, recordings, boards, submissions) |
| **Administrator** | Day-to-day operations | User directory, account actions, feature flags, email management, reports | Manage staff roles, change security policy |
| **Support agent** | Help users | View limited user profile and account status, manage support tickets, trigger password reset email | Suspend accounts, see analytics exports, change flags |
| **Trust and safety** | Handle abuse reports | Review reported content that a user has explicitly submitted with a report, suspend accounts, record decisions | Browse unreported content |
| **Operations engineer** | Infrastructure | Infrastructure, health, cost and storage dashboards, logs (redacted) | User directory personal details beyond IDs |
| **Auditor (read-only)** | Compliance review | Read audit logs, policy acceptance records, reports | Change anything |

### Rules for staff access

- **Least privilege.** Staff get the narrowest role that fits.
- **No content access by default.** No staff role can open private meetings, recordings, messages, whiteboards, files or submissions through the admin console.
- **Reported content exception.** When a user files an abuse report, the specific content they attach to the report (for example a chat message or screenshot) is visible to trust and safety. This is disclosed in the privacy policy and community guidelines.
- **Legal requests.** Any disclosure in response to a legal order is handled outside routine tooling, approved by the owner, logged, and where lawful, notified to the user.
- **Break-glass access** to production databases is limited to the owner and operations engineers, requires a stated reason, is time-limited, and creates a high-severity audit event.
- **Impersonation** ("log in as user") is not provided. If ever added, it must require user consent per session and be visibly indicated to the user.
