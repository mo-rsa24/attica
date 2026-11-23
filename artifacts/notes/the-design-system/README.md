# The design system: notes

The decisions Attica's frontend styling rests on, and the measurements behind them.

## [What this frontend is built on](what-this-frontend-is-built-on.md)

**What it holds.** The current counts of colours, type, shapes, motion and components, five candidate
ways to own the styling values, a recommendation, and the contract later design work builds against.

**How it was established.** The counting commands from the measuring plan ran on commit `17fb238` in
the design loop's worktree on 2026-11-22. A headless browser opened `/login` on that commit and read
the computed font of the body, buttons and inputs.

**What it lets you say.** How inconsistent the styling is today, in counts, and which option changes
the least while still putting every value in one file.

**What it cannot say.** The bundle size of the Tailwind 4 and Material UI options, because neither was
built.

## [Where the components live](where-the-components-live.md)

**What it holds.** The folder for shared components, the rule for what belongs there, the props of the
button, field, card and popover, and one card built from them.

**How it was established.** It describes the code on branch `loop/design`, which passes the
[42 checks on real components](../../results/do-the-design-tokens-work-on-real-components/README.md).

**What it lets you say.** Which component to reach for and how to compose one.

**What it cannot say.** How long a new person takes to build a card, because nobody has timed it.

## [Where every wizard field goes](where-every-wizard-field-goes.md)

**What it holds.** One row per field of the current wizard, its new home in the calendar create flow,
and the places where the design deliberately says something different.

**How it was established.** A script read the fields from the wizard's source at commit `17fb238`,
matched them to the table, and looked up each label in the private Claude Design canvas's source.

**What it lets you say.** No wizard field is lost: 33 fields read, 48 rows, 0 unplaced.

**What it cannot say.** Whether the flow feels right, which is the owner's call after clicking through it.

## [The create event workspace](create-event-workspace.jpg)

**What it holds.** The one-screen create flow on the private Claude Design canvas: the calendar, a
panel of five sections, the review and the guest page.

**How it was established.** Captured from the canvas during a click-through at version
`1795398117-fdf5`. The only later change aligns the guest page's heading, and
[52 logic checks](workspace-logic-checks.txt) ran on the design's source.

**What it lets you say.** The shortest path to a published event takes 6 clicks on the prototype,
against 19 on the old wizard.

**What it cannot say.** How the built screen performs, because it is not built yet.

## [The start-to-finish storyboard](storyboard-overview.png)

**What it holds.** A picture of the 17 linked screens on the Claude Design canvas, from an empty
calendar to the page guests see, in the stages Plan, Details, Book and Publish.

**How it was established.** Captured from the private canvas at version `1795395210-ae59`, after the
links were checked against the files and two stretches of the journey were clicked through.

**What it lets you say.** What the organizer sees at each step of creating an event.

**What it cannot say.** How the 17 screens behave at phone width, which has not been checked.

## [The navigation bar, before and after](navigation-before-and-after.png)

**What it holds.** The real navbar at desktop and phone widths beside the new design.

**How it was established.** The left side was captured from the running app at commit `17fb238`, signed
in as the seeded organizer on a database copy. The right side was captured from the private canvas at
version `1795395860-f990`.

**What it lets you say.** The bar drops from 129 to 64 pixels tall and gains a Create event action.

**What it cannot say.** How the bar behaves in the app, because it has not been built yet.

## [A provider's status from request to booked](provider-status-from-request-to-booked.png)

**What it holds.** Each status in the calendar flow and what the organizer or provider does to leave
it. The three blue boxes are the statuses a request can reach besides the main path.

**How it was established.** The design's statuses were compared with the request and hold state
machines in [how the whole event moves](../../results/how-the-whole-event-moves/transitions.md) and
with `backend/main/scheduling/services.py` on `loop/bugs` at commit `ae9e672`.

**What it lets you say.** The calendar flow draws every organizer and provider path in those state
machines before a booking is made.

**What it cannot say.** That each path runs end to end in the app. The code was read for these rules
and the design was clicked through, but the screens are not built.
