# Design system (Phase 02)

> Status: proposal for owner review. Tokens live in `design/tokens.json`. Visual references are in `design/mockups/`. In Phase 03 these become Tailwind theme values and shadcn/ui components restyled to this spec.

## 1. Foundations

| Foundation | Rule |
| --- | --- |
| Colour | Tokens only, never raw hex in components. Light and dark themes. Meetings default to dark. All text pairs meet WCAG AA (ratios in `BRAND.md`; new pairs checked: dark `text-secondary` 11.1:1, status text on subtle backgrounds 4.5 to 5.3:1) |
| Type | Inter. 14 px default in dense views, 16 px for reading and forms. Headings in Schibsted Grotesk 700 (`h1` to `h3`, or `.font-display`), labels 500 (D-095) |
| Spacing | 4 px grid. Page padding 24 px desktop, 16 px mobile |
| Radius | Buttons are pills. Inputs 10 px, menus 14 px, cards, dialogs and video tiles 20 px, small marks 6 px, avatars round (D-095) |
| Elevation | Flat by default. Shadows only on popovers, menus, dialogs, toasts |
| Icons | Lucide, 20 px, 1.75 stroke. Every icon-only button has a text label for screen readers and a tooltip |
| Motion | Micro feedback 100 to 160 ms; step transitions about 320 ms (slide 24 px plus fade); hand-off to a new screen about 500 ms. Ease-out curves. Nothing moves for decoration. Reduced motion makes transitions instant (D-016) |
| Focus | 2 px focus ring in `focus-ring` with 2 px offset, visible on every interactive element, never removed |

## 2. Layout

### App shell (signed in)
- **Desktop (1024 px and up):** left sidebar 240 px (logo, New meeting button, nav: Home, Meetings, Classrooms, Whiteboards, Files, Calendar), top bar with search and account menu. Menu and bar lie on `canvas`; the page is a white sheet on it with one round corner (D-095).
- **Tablet (768 to 1023 px):** sidebar collapses to 64 px icons with labels in tooltips.
- **Mobile (below 768 px):** bottom tab bar with Home, Meetings, Classrooms, Calendar, More. Whiteboards and Files under More. Top bar shows page title and account avatar.

### Meeting shell
Full screen, dark. Stage (video or shared content) fills the space. Bottom control bar fixed. Right side panel (360 px) for people, chat, details on desktop; full-screen sheet on mobile.

### Whiteboard shell
Full screen canvas. Toolbar floating at top centre (desktop) or bottom (tablet and phone, within thumb reach). Zoom and page controls bottom right. Title and share top left and right.

## 3. Components

Each component lists variants, states and accessibility notes. All components support light and dark themes, keyboard use, and visible focus.

### Actions

| Component | Variants | Notes |
| --- | --- | --- |
| Button | primary (accent), secondary (border), ghost, danger | Sizes sm 32, md 40, lg 48. One primary per view. Loading state shows spinner and keeps width; button stays disabled only while its own request runs |
| Icon button | ghost, secondary | Requires `aria-label` and tooltip |
| Call control | toggle (mic, camera), action (share, react), leave (danger, pill) | 48 px round. Off state shows slashed icon on red-tinted background, plus text label on hover and for screen readers ("Microphone off"). Keyboard shortcuts shown in tooltip |
| Split button | primary with menu | Used for "New meeting" (start now / schedule / get a link) |
| Link | inline, standalone | Underlined in body text |

### Inputs

| Component | Notes |
| --- | --- |
| Text field | Label always visible above (no placeholder-only labels). Help text below. Error text in danger colour with icon, linked by `aria-describedby` |
| Password field | Show/hide toggle; strength hint in words, not just colour |
| Code field | Meeting and class codes in mono font, auto-formats (`abc-defg-hij`), paste-friendly |
| Select, combobox | Native select on mobile |
| Checkbox, radio, switch | Switch for instant settings, checkbox for forms that need Save. Consent checkboxes never pre-ticked |
| Date and time picker | Shows user's time zone; keyboard typing allowed |
| Textarea | For announcements, feedback; auto-grow |
| File drop | Click or drag; shows size limit and allowed types up front; per-file progress and scan status ("Checking file") |
| Search | In top bar; `/` shortcut focuses it |

### Seamless flow components (D-016)

| Component | Notes |
| --- | --- |
| Auth layout | Desktop split screen (brand area plus step panel); phone brand area plus bottom sheet that rises on open |
| Step transition | Steps slide and fade (forward from the right, Back from the left); focus moves to the first field; status announced politely |
| Code input | 6 boxes, 56 px tall, mono digits; auto-advance, Backspace goes back, arrow keys move, paste fills all; auto-submits on the 6th digit; filled boxes tint to `accent-subtle`; wrong code shakes once, tints red and clears |
| Logo loader | The Connect ring turning with the dot in its gap; used for any wait over 400 ms in flows (checking, signing in, setting up, joining a meeting). Replaces generic spinners |
| Success moment | Ring closes around a check (about 500 ms), then the next screen fades in. No confetti |
| Resend timer | "Resend code in 30s", becomes a link when ready |

### Navigation

| Component | Notes |
| --- | --- |
| Sidebar nav item | Icon plus label, active state uses `accent-subtle` background and accent text, `aria-current="page"` |
| Tabs | Underline style; used in classroom (Stream, Classwork, People, Grades) and settings |
| Breadcrumb | Only in admin and deep file folders |
| Bottom tab bar | Mobile only, 5 items max |

### Content and data

| Component | Notes |
| --- | --- |
| List row | The default way to show things (meetings, boards, assignments, files). Leading icon or avatar, title, meta line, trailing action. No cards around single rows |
| Section | Heading plus list. Replaces decorative cards. Light divider between rows |
| Table | Admin, gradebook, people. Sticky header, sortable columns with `aria-sort`, row actions in a menu |
| Avatar | Image or initials on a neutral background (colour picked from a small accessible set by user ID). Sizes 24, 32, 40, 64 |
| Class card | Classes as a grid: the name on the class's own deep colour, what is waiting under it, Join while a class meets. The same colour heads the class page (`deepFor` in `src/lib/person-colour.ts`) |
| Badge | Small status label: Verified, Pending, Late, Graded, Live, Recording. Always text, never colour alone |
| Empty state | One sentence and one action. No illustrations |
| Skeleton | Shown after 300 ms of loading, matches final layout |
| Stat (admin only) | Label, number, change versus last period in words ("12 more than last week") |
| Chart (admin only) | Line and bar only, labelled axes, data table alternative |

### Feedback

| Component | Notes |
| --- | --- |
| Toast | Bottom left desktop, top on mobile. Auto-dismiss 5 s unless it has an action; pauses on hover and focus; announced politely to screen readers |
| Inline alert | Info, success, warning, danger; used for page-level problems (offline, camera blocked) |
| Banner | Only for account-level issues (verify email, policy update). Dismissible where allowed |
| Dialog | Title, body, actions right-aligned (primary last). Focus trapped, Escape closes unless destructive confirm in progress. Used sparingly |
| Confirm dialog | For destructive actions only; names the thing ("Delete Algebra lesson?") |
| Progress | Uploads, exports |

### Meeting components

| Component | Notes |
| --- | --- |
| Video tile | 12 px radius, name label bottom left, mic-off icon, speaking indicator (2 px accent outline plus screen-reader-silent), connection icon when poor. Camera-off shows avatar on `surface` |
| Gallery grid | Auto layout by count and screen size; max 25 per page on desktop, 4 on phone, paging arrows |
| Filmstrip | Used beside screen share or whiteboard |
| Control bar | Left: time and meeting code. Centre: mic, camera, share, whiteboard, react, raise hand, more, leave. Right: people, chat, details |
| Pre-join panel | Large preview, device selects, mic level meter, name field for guests, Join now or Ask to join |
| Participant row | Avatar, name, role tag (Host, Co-host, Guest), mic and hand state, row menu for host actions |
| Waiting room list | Name, time waiting, Admit and Deny; Admit all at top |
| Chat message | Name, time, text; links safe-rendered; host-only private messages labelled |
| Status chips | Recording (red dot plus text), Captions on, Locked, Waiting room on; always visible top left of stage |
| Reaction | Brief floating emoji, disabled under reduced motion (shown in chat instead) |

### Whiteboard components

| Component | Notes |
| --- | --- |
| Toolbar | Select, pen, highlighter, eraser, shapes, text, image or PDF, undo, redo; active tool clearly marked; keyboard shortcuts (V, P, H, E, R, T) |
| Colour and size picker | Six pen colours, three sizes; recent colours |
| Presence | Collaborator cursors with name labels; avatar stack top right |
| Page strip | Thumbnails for multi-page boards |
| Save status | "Saved", "Saving", "Offline, changes will sync" |

### Classroom components

| Component | Notes |
| --- | --- |
| Class header | Class name, section, class code (with copy and show-big option for projecting), Start meeting button |
| Announcement | Author, time, text, attachments, comments |
| Assignment row | Title, due date, status for students (Assigned, Turned in, Late, Graded), counts for teachers (Turned in 14 of 20) |
| Submission panel | Student's attachments, Add work, Turn in / Unsubmit |
| Grading view | Student list left, submission centre, grade and feedback right; next and previous student |

## 4. States every screen must design

1. **Loading** (skeleton after 300 ms).
2. **Empty** (first use, one sentence and one action).
3. **Error** (what happened, what to do, retry).
4. **Offline** (inline alert; whiteboards keep working locally).
5. **No permission** (explain who can grant access).
6. **Partial** (for example camera works, mic blocked).

## 5. Responsive rules

| Breakpoint | Behaviour |
| --- | --- |
| Below 640 px (phone) | Single column. Bottom tab bar. Meeting shows active speaker plus 3 thumbnails; panels open as full-screen sheets. Whiteboard toolbar at bottom |
| 640 to 1023 px (tablet) | Collapsed sidebar. Whiteboard optimised for stylus, toolbar at bottom or side (user choice for left-handed use) |
| 1024 px and up (desktop) | Full sidebar. Side panels sit beside content, never over video |

Touch targets at least 44 by 44 px on touch devices. No hover-only actions: everything on hover is also reachable by tap and keyboard.

## 6. Keyboard shortcuts (meetings)

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Toggle mic | Ctrl + D | Cmd + D |
| Toggle camera | Ctrl + E | Cmd + E |
| Raise or lower hand | Ctrl + Alt + H | Ctrl + Cmd + H |
| Open chat | Ctrl + Alt + C | Ctrl + Cmd + C |
| Open people | Ctrl + Alt + P | Ctrl + Cmd + P |
| Show shortcuts | ? | ? |

Shortcuts are listed in a help dialog and can be turned off in Accessibility settings. Final keys are checked in Phase 08 against browser and screen reader conflicts.

## 7. Accessibility checklist for components

- Text sizes are in `rem`, never `px`, so they follow the person's own text size. Only words inside a drawing are an exception.
- Correct role and name for every control.
- Visible focus, logical tab order, no keyboard traps (except in dialogs, by design).
- Live region announcements for: someone joins or leaves (batched), hand raised, new chat message (optional setting), recording started, you were muted by host.
- Captions area never covers the speaker's name label.
- Respect `prefers-reduced-motion`, `prefers-contrast` and `prefers-color-scheme`.
- Zoom to 200% without loss of function; reflow at 320 px width.

## 8. What the system deliberately does not include

Hero banners, gradient buttons, decorative cards around everything, upgrade prompts, confetti, illustration-heavy empty states, vanity counters on user screens.
