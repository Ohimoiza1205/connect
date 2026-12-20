# Legal requirements

> Status: draft for owner review (Phase 00). This is a planning document, not legal advice. Every policy produced by Claude is a **draft requiring review by a qualified lawyer** in the relevant jurisdictions before it is relied on.

## 1. Company formation (owner tasks, not software)

| Task | Status | Notes |
| --- | --- | --- |
| Choose jurisdiction of incorporation | Open | Affects privacy law, tax, liability |
| Incorporate legal entity | Open | Required before contracting with sub-processors as a company and before public launch |
| Registered address | Open | Do not publish any address until one legally exists |
| Trademark search and filing for final name | Open | "Connect" is a common term; high risk of conflict. See D-OPEN-01 |
| Domain registration | Open | After trademark check |
| Business bank account and accounting | Open | Needed for paying infrastructure as a company |
| Insurance (cyber liability, professional) | Open | Recommended before public launch |
| Privacy contact, and DPO or EU/UK representative if required | Open | Depends on user base and jurisdiction |

**Rule:** No document, page or UI may state or imply that Connect is incorporated, registered, certified or compliant with any standard until that is true and verifiable.

## 2. Policies to draft

| Policy | Purpose | Phase drafted | Key contents |
| --- | --- | --- | --- |
| Terms of Service | Contract with users | 04 | Eligibility and age, accounts, acceptable use reference, user content ownership and licence to operate the service, teacher responsibilities, termination, disclaimers, limitation of liability, governing law (placeholder), changes to terms |
| Privacy Policy | Transparency | 04 | Data inventory from `PRIVACY_REQUIREMENTS.md`, purposes, legal bases, sub-processors, retention, rights, transfers, children, contact, registration notifications to owner, abuse report review |
| Acceptable Use Policy | Prevent abuse | 04 | Prohibited content and conduct, recording without consent, harassment, illegal content, security testing rules |
| Cookie Policy | Cookie disclosure | 04 | Essential cookies list; analytics approach |
| Community Guidelines | Conduct standards | 04 | Respect, safety, classroom conduct, reporting, enforcement steps |
| Accessibility Statement | Commitments | 04 | Target standard (WCAG 2.2 AA), known limitations, contact for issues |
| Security page | Practices | 04 | Factual description of controls actually in place; responsible disclosure |
| Recording notice | Consent | 15 | In-meeting notice text, recording rules in terms |
| Data Processing Addendum | For schools and organisations | Later | When institutions adopt Connect |
| Copyright / takedown process | IP complaints | 04 | Notice and takedown procedure (DMCA-style agent registration if US) |

All policy pages show: version number, effective date, last updated date, and the notice "Draft, pending legal review" until approved.

## 3. Consent and records (functional requirements)

| ID | Requirement | Phase |
| --- | --- | --- |
| LEG-01 | Store every policy version with content hash, effective date and material flag | 05 |
| LEG-02 | Record which Terms and Privacy versions each user accepted, with timestamp | 05 |
| LEG-03 | Clickwrap acceptance at signup (unticked checkbox or explicit button wording) | 05 |
| LEG-04 | Material changes: advance notice by email and in-app; re-acceptance on next sign-in after effective date | 16 |
| LEG-05 | Users can view the policies they accepted and when | 16 |
| LEG-06 | Data export and deletion requests (see privacy) | 16 |
| LEG-07 | Recording consent: indicator, join notice, consent record | 15 |
| LEG-08 | Retention and deletion schedule implemented as automated jobs | 16 |
| LEG-09 | Children's privacy requirements addressed before allowing minors in classrooms | Before 19 |
| LEG-10 | Marketing email only with opt-in; unsubscribe in every message | 13 |

## 4. Recording law

Recording laws differ: some places require one-party consent, others all-party consent. Connect's approach is to make recording always visible and announced, notify joiners before entry, place responsibility on the host in the Terms, and let participants leave. Counsel to confirm adequacy for target regions.

## 5. Intellectual property

- Users own the content they create. Terms grant Connect a limited licence to host and process it only to provide the service.
- Open-source licences of all dependencies must be tracked (license checker in CI). Copyleft (GPL, AGPL) dependencies require explicit approval.
- Brand assets created in Phase 01 must be original; no use of competitors' marks, icons or trade dress.

## 6. Website claims rules

- No fabricated testimonials, customer logos, user counts, press mentions, awards, addresses, phone numbers or certifications.
- Feature claims only for features that are released.
- "Free" claims must be accurate and must not hide limits; fair-use limits are published.
