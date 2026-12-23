# Autonomous log

What was debated, decided, built and checked during the unattended work that started on 2026-12-23. Each track keeps its own heading.

## Website

### Round 1 (2026-12-23)

**Audit.** Three separate reviews of the live site:

- Critic: "tidy, but it reads as a SaaS template with stock footage". Dead controls in the centrepiece, "Pause" that did not pause everything, claims the product does not back (reactions, barking), and nothing that could only be Connect.
- Designer: the product sat below the fold, 2,300 px of scroll story carried three sentences, the same seven faces were recycled in four places.
- Architect: fast already (first paint 0.2 s on desktop, 1.8 s on a slow phone, 162 KB of script). Real defects: focus lost when pinning, blank story without JavaScript, a switch invisible in high contrast, no link previews, robots or sitemap.

**Research.** What current flagship sites share: a working product in the hero rather than a picture of it (Linear, Amplitude), messages that change with the visitor's team (Figma), and motion that explains instead of decorating. Scroll-driven CSS became available in every major browser in October 2026, but we chose step changes: they read as an app changing view and never stop half way. Sources: [SaaSFrame](https://www.saasframe.io/blog/10-saas-landing-page-trends-for-2026-with-real-examples), [Department of Product](https://departmentofproduct.substack.com/p/deep-homepage-ux-explored), [InfoQ](https://infoq.com/news/2026/12/firefox-159-scroll-animations).

**Debate.** Proposal: one lesson whose drawing travels from call to board to homework to feedback.

| Question | For | Against | Outcome |
| --- | --- | --- | --- |
| Fractions in the hero | Instantly understood, one tap completes it | Says "schools only" to a team lead or a grandparent | Family call first, with Team and Class one tap away and the same circle in all three |
| Visitor's own camera in the empty seat | The moment people would remember | A blocked prompt would also block their first real call; children visit this page | No camera |
| Replay of every pen stroke | Lovely to play with | The product keeps versions, not strokes | Three versions, like the app |
| A mark for the answer | Closes the loop | Suggests Connect marks work by itself | A comment that describes the board, labelled as a sample |
| "50 people", "nobody walks in uninvited" | Strong lines | Not measured; hosts can switch the lobby off | Reworded or moved to stated goals |

**Built.** D-044.

**Checked.** Website and landing suites on desktop and phone, accessibility scan of every page, 320 px width, no JavaScript, reduced motion, script budget (167 KB of 220 KB).
