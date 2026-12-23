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

### Round 2 (2026-12-23)

**Reviewed by three fresh agents** (a designer on craft, a first-time visitor who checked every claim, an engineer trying to break it). What they found and what changed:

- **Broken.** A finger could not draw with the pen: the page scrolled instead. After a fast jump the stage could show the wrong step. Turning in, and moving between the two sides of the lobby, dropped keyboard focus. The 404 page had lost its header button style. All fixed, each with a test except the 404 style.
- **Overstated.** There is no speaker check, staff "cannot look in" was broader than the console it describes, guests are not age checked, the lobby can be turned off, captions and blur depend on the browser, phones cannot share a screen, and uploads are not scanned for viruses. The pages now say so.
- **Flat.** Old parts now leave as new ones arrive, so the board never crosses an empty frame. Bigger step headings. The homework card fits its content. The closing board is the largest on the page and can be drawn on. The Features page shows its samples before its lists. The small print went from seven rows to five.
- **New.** Pen drawings beside the titles of Help, Contact, Security and Status, in the same hand as the home page. Screens from 1600 px wide get a larger layout.

**Decided against.** One long pen line drawn by scrolling down the page (seen on many sites, and it would compete with the board). Three columns when the guest arrives in the lobby (tried it: it cut Grandma in half).

**Still open.** A board from a meeting cannot be handed in yet, only one made for the assignment. The app track has been asked for "use one of my boards". The app track has since built it, so its pull request must be merged before this page goes online. The About photo is 1,200 px wide and a little soft on sharp screens; a larger original could not be downloaded.

**Checked.** Landing and website suites on desktop and phone: 132 passed before the new tests, and the new tests pass (7, with 2 skipped where they do not apply).

### Round 3 (2026-12-23)

**Debate.** A designer was asked what is still weakest and whether phones should get a pinned stage. A sceptic was asked whether the drawing should follow the visitor into a new account.

| Question | Position | Outcome |
| --- | --- | --- |
| Pin the stage on phones | Designer first said yes, then argued against it: the call is taller than a small phone and a pinned pen traps scrolling | Pin only the board. It is live in the call, shrinks and becomes a picture once the steps begin, so scrolling always works |
| Does shading the last quarter pay off? | No: it draws well but nobody in the call notices | The footage already has the answer. Grandma and Grandpa wave, and in the Team call Daniel laughs and signals OK. No new footage, no words |
| Weakest page | Features: 24 equal fragments under good samples | Samples first, then one plain list of everything |
| Carry the drawing into a new account | For: the page promises one drawing that travels, then stops at a picture. Against: shared school computers, a new input from the open internet, privacy wording | Yes, but only by the visitor's own choice, in the same tab, for one hour. That is round 4 |

**Also fixed.** Shading before Sam had finished froze his half of the work. The visitor's changes are now kept apart from his.

**Built.** `useMediaQuery`, the pinned board (`.stage-slot`), clip reactions (`Cue` in `auto-video.tsx`), the visitor's own quarter in the "You" seat, the teacher on video beside the comment, the closing board first on phones.

**Checked.** Landing and website suites on desktop and phone after the change, with new tests for the reaction and the pinned board; screenshots at 390 x 844, 360 x 640 and 1440 x 900.
