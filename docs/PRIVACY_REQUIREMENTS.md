# Privacy requirements

> Status: draft for owner review (Phase 00). Not legal advice. Final obligations depend on where Connect is incorporated and where its users are, and must be confirmed by a qualified lawyer.

## 1. Principles

- **Data minimisation.** Collect only what a feature needs.
- **Purpose limitation.** Use data only for the purposes disclosed.
- **Transparency.** The privacy policy lists every category of data, why, how long and who processes it.
- **User control.** Users can see, export, correct and delete their data.
- **No surveillance.** Staff do not access private content. No selling of personal data. No behavioural advertising.
- **Privacy by design.** Every feature lists its personal data in the inventory below before it ships.

## 2. Likely applicable frameworks (to confirm with counsel)

| Framework                         | When it applies                                                   |
| --------------------------------- | ----------------------------------------------------------------- |
| GDPR (EU) and UK GDPR             | Users in the EU or UK                                             |
| NDPA 2023 (Nigeria)               | If the company or users are in Nigeria                            |
| CCPA/CPRA and other US state laws | Thresholds may not apply initially, but design to their standards |
| COPPA (US)                        | Any user under 13 in the US, or a service directed at children    |
| FERPA (US)                        | If schools use Connect for student records                        |
| UK Age Appropriate Design Code    | Services likely to be accessed by children in the UK              |
| ePrivacy / PECR                   | Cookies and electronic marketing                                  |

## 3. Data inventory (initial)

| Category                      | Examples                                                                                                                  | Purpose                                                                                  | Legal basis (GDPR terms, to confirm)             | Retention (proposed)                                                                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account                       | Name, email, password hash, avatar, time zone                                                                             | Provide the service                                                                      | Contract                                         | Life of account, then deleted within 30 days after grace period                                                                                     |
| Authentication                | Sessions, device class, IP address, MFA factors                                                                           | Security                                                                                 | Legitimate interest                              | Sessions 90 days; security logs 12 months                                                                                                           |
| Consent records               | Policy version, timestamp                                                                                                 | Legal compliance                                                                         | Legal obligation                                 | Life of account plus limitation period (to confirm)                                                                                                 |
| Meeting metadata              | Meeting IDs, host, participant IDs, join and leave times                                                                  | Service, host history, operations                                                        | Contract / legitimate interest                   | 12 months                                                                                                                                           |
| Meeting notes                 | Plan, notes, to-dos, who wrote them                                                                                       | Service, chosen by people in the meeting                                                 | Contract                                         | 12 months after the day they belong to                                                                                                              |
| Days in a meeting             | Which days an account was in a meeting (no times, no durations)                                                           | Decides which days' notes the person can read (D-049)                                    | Contract                                         | 12 months                                                                                                                                           |
| Polls and questions in calls  | Question, choices, who chose what, questions and votes (D-083)                                                            | Service, chosen by people in the meeting                                                 | Contract                                         | With the meeting                                                                                                                                    |
| Booking page                  | Name, free hours, time zone; who booked a meeting (D-083)                                                                 | Lets others pick a time                                                                  | Contract                                         | Until changed or the account is deleted                                                                                                             |
| Meeting media                 | Audio, video, screen                                                                                                      | Real-time delivery only                                                                  | Contract                                         | Not stored unless recorded                                                                                                                          |
| Lesson replays (D-095)        | Whiteboard changes with times, voices of adults who said yes, their captions as text, private marks                       | User-requested feature                                                                   | Consent for each voice, notice for everyone      | 12 months, or until deleted by the teacher; a voice until its owner removes it                                                                      |
| Recordings and transcripts    | Video files, captions                                                                                                     | User-requested feature                                                                   | Contract plus participant notice                 | Local recordings stay on the recorder's computer (D-035); Connect keeps only who recorded and when. Cloud recording retention to decide with REC-02 |
| Chat and messages             | Message text, attachments, voice messages, reactions, messages waiting for their time (D-083)                             | Communication                                                                            | Contract                                         | Meeting chat: with meeting unless saved; DMs: until deleted                                                                                         |
| Whiteboards                   | Board content, versions                                                                                                   | Collaboration                                                                            | Contract                                         | Until deleted; versions pruned after 90 days                                                                                                        |
| Classroom data                | Classes, posts, materials, assignments, submissions, quiz answers, grading tables, saved comments, grades                 | Education features                                                                       | Contract                                         | Until class deleted; owner and student export available                                                                                             |
| Files                         | Uploaded files                                                                                                            | Storage                                                                                  | Contract                                         | Until deleted                                                                                                                                       |
| Support                       | Tickets, emails                                                                                                           | Support                                                                                  | Legitimate interest                              | 24 months                                                                                                                                           |
| Abuse reports                 | Reported content (last 30 messages if the reporter agrees), where the two met, the name a guest used, decisions (D-063)   | Safety                                                                                   | Legitimate interest                              | 24 months                                                                                                                                           |
| Parent's permission           | Parent's email, answer, policy versions agreed to, when they last opened the parent page, whether staff closed it (D-066) | Permission for a 12-year-old                                                             | Consent, legal obligation                        | With the child's account. Links and visits: 30 minutes                                                                                              |
| Removals from a class         | Class, account, date, whether they left by themselves (D-063)                                                             | A removed person can only ask to come back; both can still report someone from the class | Legitimate interest                              | Removed: until the class or account is deleted, or a teacher lets them back in. Left by themselves: 90 days                                         |
| Blocks                        | Who blocked whom, when, and the name at that moment (D-063)                                                               | Safety                                                                                   | Legitimate interest                              | Until taken back, or an account is deleted                                                                                                          |
| Analytics                     | Aggregated usage, signup source                                                                                           | Improve service, operate                                                                 | Legitimate interest (or consent if cookies used) | Aggregates indefinitely; raw events 13 months                                                                                                       |
| Problem reports from browsers | Kind of page, type of error, line in our code, browser name and main version; no account, address or text (D-061)         | Find and repair faults                                                                   | Legitimate interest                              | Counts 30 days; hashed network address for limits, a few hours                                                                                      |
| Email events                  | Delivery status                                                                                                           | Deliverability                                                                           | Legitimate interest                              | 12 months                                                                                                                                           |
| Audit logs                    | Admin actions                                                                                                             | Security, accountability                                                                 | Legitimate interest / legal obligation           | 24 months minimum                                                                                                                                   |

## 4. Requirements

| ID      | Requirement                                                                                     | Phase                  |
| ------- | ----------------------------------------------------------------------------------------------- | ---------------------- |
| PRIV-01 | Privacy policy published before any real user signs up, matching this inventory                 | 04 / 05                |
| PRIV-02 | Consent records: policy version and timestamp at signup and on material changes                 | 05                     |
| PRIV-03 | Download my data in a machine-readable format (JSON plus original files)                        | 16                     |
| PRIV-04 | Delete my account with grace period; deletion cascades or anonymises per inventory              | 05 / 16                |
| PRIV-05 | Correct my data via profile settings                                                            | 05                     |
| PRIV-06 | Data request tracking in Admin with response deadlines (30 days under GDPR)                     | 16                     |
| PRIV-07 | Recording consent: visible indicator, join notice, and record of who started recording and when | 15                     |
| PRIV-08 | Cookie use limited to essential cookies; analytics cookieless or consent-gated                  | 04                     |
| PRIV-09 | Sub-processor list maintained and published (hosting, email, storage, media if managed)         | 04                     |
| PRIV-10 | Data processing agreements signed with each sub-processor                                       | Owner task before beta |
| PRIV-11 | Cross-border transfer mechanisms documented (for example SCCs)                                  | Owner and counsel      |
| PRIV-12 | Logs pseudonymise or truncate IP addresses where full IP is not needed                          | 03 onward              |
| PRIV-13 | Retention jobs automatically delete or anonymise expired data                                   | 16                     |
| PRIV-14 | Registration notifications to owner disclosed in privacy policy                                 | 06                     |
| PRIV-15 | Admin never shows private content (see `ADMIN_REQUIREMENTS.md`)                                 | 06                     |
| PRIV-16 | Data protection impact assessment (DPIA) for recording, transcription and classroom features    | Before 11 and 15       |

Phase 16 status for each requirement is in `SECURITY_REVIEW.md`.

## 5. Children and students

The minimum age is **12** (D-012). Users aged 12 are children under COPPA (US), may be under the digital age of consent in the EU and UK, and are minors under Nigeria's NDPA. Until the following are complete and reviewed by counsel, under-13 users join only with a parent setting up or approving the account, and users under 18 get high-privacy defaults:

- Decide minimum age per region and implement a neutral age gate (no pre-filled values, no hints about the "right" answer).
- If under-13 (US) users are allowed: COPPA-compliant verifiable parental consent, or a school-consent model under FTC guidance, plus restrictions on data use.
- Built (D-066): a parent is told what is kept and who sees it, can look at the account's classes, take permission back and have it erased. Not built: a check of who the parent is (D-OPEN-21).
- If schools adopt Connect: data processing agreements with schools, FERPA-aligned handling, school as controller where appropriate.
- High-privacy defaults for minors (no public profiles, no DMs with adults outside classes, limited discoverability).
- Teacher responsibilities clearly stated in terms and help center.

## 6. What we will never do

- Sell personal data.
- Use content (meetings, messages, boards, submissions) for advertising.
- Train AI models on user content without explicit, separate, opt-in consent.
- Let staff browse private content.
