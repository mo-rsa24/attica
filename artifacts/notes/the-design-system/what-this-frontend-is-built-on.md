# What Attica's frontend is built on

The numbers below come from commit `17fb238`, measured on 2026-11-22 over 110 JavaScript files and
25,852 lines in `frontend/src`, using the commands pinned in
[the measuring plan](../../../plans/create-event-end-to-end/plans/the-design-system/plans/01-measure-it-and-take-the-stack-decision.md#2--pin-the-eight-counting-commands-and-run-them).

**Status: accepted on 2026-11-22.** The owner told the organizer loop to answer this decision and
named no alternative, so that loop recorded the recommended option in board question 10. The owner
then said yes to the token values in `frontend/src/styles/tokens.css`, on branch `loop/design`, in
board question 13.

## The decision

Styling values live as CSS custom properties in `frontend/src/styles/tokens.css`. Tailwind 3 reads
them through `tailwind.config.js`. A screen takes the design's font by sitting inside the
`.design-root` class, and Material UI reads that font through a theme nested around any first-event
screen that still uses it. Every other screen keeps its current font. This changes no build step and
leaves the client data layer untouched.

| Decision | Recommended | Why |
|---|---|---|
| Who owns the values | CSS custom properties, read by Tailwind 3 and Material UI | one readable file, 3 files changed to start, 0 pages forced to migrate, no build change |
| Typeface for the first-event screens | Inter | it is already imported at `frontend/src/index.css:2`, and it stays legible at the small sizes a calendar uses |
| Icons for new components | `lucide-react` | already installed and used in 7 files, while the 47 `react-icons` files stay until each is touched |
| Dates for new components | `dayjs` | already used in 5 files, and `react-big-calendar` can use it |

No signature is written by hand. The acceptance is the answers to board questions 10 and 13 in
`artifacts/notes/progress/board.json`.

## What the app does today

**Colour.** 278 distinct Tailwind colour utilities across 19 colour families, plus 58 distinct
hand-written hex values in 9 files. Grey is written two ways (`gray` 1,460 uses, `slate` 574), and so
is the accent (`pink` 351, `rose` 160). The design system's master plan records 287 utilities for this
count, and the same command on commit `17fb238` returns 278.

**Type.** 11 text sizes, led by `text-sm` at 643 uses, and 6 weights, led by `font-semibold` at 498.

**The font on screen.** A browser on `/login` reports `Roboto, Helvetica, Arial, sans-serif` for the
body, buttons and inputs, and the page declares no Roboto font file. Each computer therefore shows
Roboto only if it happens to be installed, and Helvetica or Arial otherwise.

**Shape.** 7 corner radii, led by `rounded-xl` at 268 uses, and 8 shadow steps, led by `shadow-sm` at
96. `shadow-xs` is used 3 times, at `frontend/src/ListingReview.jsx:374`, `:381` and `:389`, and
renders nothing in Tailwind 3.

**Motion.** Tailwind durations of 200, 300 and 500 ms, stylesheet durations of 250, 260, 300, 470, 560
and 620 ms, and `framer-motion` in 17 files. `animate-fade-in-down` and `animate-fade-in` are used at
`frontend/src/EventListingPage.jsx:19` and `frontend/src/PostCard.jsx:21` and defined nowhere.

**Components.** 292 `<button>` elements in 64 files, with 278 distinct `px-N py-N` class strings. The
first-event files alone hold 79 buttons and 21 form fields.

**Layout.** 0 container queries, and 15 files render into a drawer, a sidebar or an `<aside>`.

## The five candidates

| Candidate | Where values live | Files to start | Container queries | Can a check catch invented styles | Shipped code | What a new person learns | Build change | Client data layer |
|---|---|---|---|---|---|---|---|---|
| **CSS custom properties, read by both (recommended)** | one file, `tokens.css` | 3: `tokens.css`, `tailwind.config.js`, `main.jsx` | native CSS `@container`, no plugin | yes, by a search for hex values and a lint rule for unknown classes | one small stylesheet, no new JavaScript | one file of names | none | survives |
| Tailwind 3, configured | `tailwind.config.js` | 1 | needs a plugin for utility classes | yes | none | the config file | none | survives |
| Tailwind 4 | CSS, in Tailwind's `@theme` | the build plus up to 87 files with class names, because the shadow and radius names change | built in | yes | smaller stylesheet, size unmeasured | new config and renamed classes | yes: PostCSS and the Vite plugin chain | survives |
| Material UI owns it, Tailwind removed | `createTheme()` | 87 files with class names | through `sx` or plain CSS | partly, because `sx` values are objects | more component JavaScript, size unmeasured | MUI's theme and `sx` | yes: Tailwind leaves the build | survives |
| Keep both and document who owns what | two places | 0 | plain CSS only | no single source to check against | none | two systems and the rule between them | none | survives |

None of the five changes the API a component calls to fetch data. The two scopes meet only in what
ships in the bundle.

**Why Tailwind 3 alone lost.** Its config is invisible to plain CSS, so the stylesheet's 594 lines and
any container rule would keep their own values.

**Why Tailwind 4 lost for now.** It changes how the frontend builds and renames classes across up to
87 files, in the same weeks five loops are editing this code. Values held in CSS custom properties
carry over if the upgrade happens later.

**Why Material UI as owner lost.** Tailwind class names appear in 87 files and Material UI in 10, so
it costs the largest rewrite for the smallest existing footprint.

**Why keeping both lost.** It costs nothing and leaves a person with two places to look, which is the
problem this work exists to remove.

## The contract the next plans build against

**The file.** Tokens live in `frontend/src/styles/tokens.css`, and adding a token is an edit there.

**The notation.** A colour is stored as RGB channels, such as `--color-action-primary: 225 29 72`, so
Tailwind can apply an opacity with `bg-action-primary/50`. Names describe a job and contain no hue or
shade.

**How a component reads one.** Through a Tailwind class named after the token, or `var(--name)` in
plain CSS. Material UI takes only the font, through a theme nested around a first-event screen that
still uses it. `App.jsx` keeps its global theme, so no other screen changes.

**When a token is missing.** Add it to `tokens.css` with a one-line comment. A page never writes a raw
colour, size, radius, shadow or duration.

## What the token values were checked against

| Check | Result |
|---|---|
| Stylesheet Tailwind generates for the existing screens, old config against new | byte-identical, 129,694 bytes each |
| Text and control contrast, by the WCAG ratio (4.5 for text, 3 for control edges and focus) | 19 of 19 pairs pass, lowest text pair 4.60 (white on the primary action) |
| Production build | succeeds |
| Preview page at 1280 and 390 pixels wide | no horizontal overflow and no page errors |
| Reduced-motion setting | the state movement falls from 150 ms to 1 ms |
| Font on `/login` after the change | still `Roboto, Helvetica, Arial, sans-serif`, so the existing screen is unchanged |

## What this leaves open

`react-calendar` and `websocket` are imported by no file. Removing them is left to the plan that
proves the design system, because the first-event screens do not depend on either.

Bundle sizes for the two rejected framework moves are unmeasured, and neither build was run.
