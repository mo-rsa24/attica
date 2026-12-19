# The design system: notes

The decisions Attica's frontend styling rests on, and the measurements behind them.

## [What the other screens hold](what-the-other-screens-hold.md)

**What it holds.** Every section, field, action and state of My Events, the event page, both
dashboards, availability and the ticket buyer page, with what on them is fake or broken.

**How it was established.** An agent read the React and Django code on `loop/organizer` at commit
`8f4f7c3`. The availability, calendar and decline failures were then rechecked in the code by hand.

**What it lets you say.** What a redesign of these screens has to keep and what it must not copy.

**What it cannot say.** How the screens behave at runtime, because none of them was run.

## [The other screens, on desktop](other-screens-on-desktop.png) and [on a phone](other-screens-on-a-phone.png)

**What it holds.** Designs for the organizer's My work, the event page, the provider's work page,
availability and My Tickets, on the Other screens page of the private canvas at version
`1795420385-95f8`. Their sources, [build spec](other-screens-design/build-spec.md) and
[81 logic checks](other-screens-design/screen-logic-checks.txt) are in
[the other screens folder](other-screens-design/).

**How it was established.** Each design was built from [the screen inventory](what-the-other-screens-hold.md).
A script found a labelled home for all [50 features](other-screens-design/feature-coverage.txt) listed
from it. A local previewer in a headless browser ran 21 real-click steps at 1440 and at 390 pixels
wide, and found no text below WCAG AA contrast and no control under 24 pixels on each opening view.
All five were then opened in Chrome on the real canvas in a 1,707 by 735 pixel view. My work's tabs and
rows, the event page's Reserve, the provider's Propose new time and availability's overlap error were
clicked there.

**What it lets you say.** The designs keep those 50 features and leave out what the inventory lists as
fake, such as the hardcoded FAQ and other buyers' tickets.

**What it cannot say.** How they behave at phone width on the real canvas, because phone width was only
run in the local previewer. The 50 features were listed by hand, so a feature missing from that list
would not be caught. Nothing here is built, and their build comes after row E-1.

## [The artist, venue and service view](provider-view-design/provider-view.png)

**What it holds.** One view for every provider with a banner, face, gallery, full-screen photos and video,
inside an event, as a full profile and as the owner's own profile. Its source and
[build spec](provider-view-design/build-spec.md) are in [the provider view folder](provider-view-design/).

**How it was established.** The board was built on the canvas at version `1795434020-d93a` with generated
sample pictures. A local previewer rendered 6 providers in 8 states at 1440, 1000 and 390 pixels with
[no faults](provider-view-design/provider-view-checks.txt). The main paths were then clicked in Chrome on
the real canvas at desktop size.

**What it lets you say.** A provider with full, partial or no media has a designed state.

**What it cannot say.** How real photos crop, because the board uses sample pictures. Escape in the
full-screen view was only tested in the previewer, because the canvas uses Escape to leave its play mode.
Nothing here is built, and a stored banner or video needs a migration.

## [Brief for Claude Design: event creation and the wide screens](claude-design-brief-event-creation-and-wide-screens.md)

**What it holds.** The paste-ready brief for redesigning the create-event workspace, the published state, the venue, artist and provider screens and the dashboard event card at desktop width, with the facts and limits already settled.

**How it was established.** Built from the decisions of 4 and 16 December, the design notes above and the code check of 19 December that found the live-event lock and the dashboard date fault.

**What it cannot say.** How the redesign looks. Nothing in it is drawn or built yet.

## [The built workspace](built-workspace-review.png)

**What it holds.** The real create event workspace at commit `4f58152`, filling in Where and live at
desktop width, and Where on a phone.

**How it was established.** The commit ran on a database copy, signed in as the seeded organizer. A
browser walked one event from a slot to published at 1440, 1000 and 390 pixels wide.

**What it lets you say.** The build matches the approved design and publishes in 6 clicks when the
organizer picks a listed venue, with no text below WCAG AA contrast on the screens walked.

**What it cannot say.** How the venue, artist and service rows look, because rows P-1 to P-3 build them.

## [My work, before and after](my-work-before-and-after.png)

**What it holds.** The real organizer dashboard beside the new My work design, with the same 5 sample
events in each.

**How it was established.** The left side ran from commit `8f4f7c3` on a database copy, signed in as
the seeded organizer, with 2 drafts, 3 live events, 4 requests and 4 bookings loaded. The right side
is the design at canvas version `1795408567-abda`, drawn by a local previewer.

**What it lets you say.** On that data, all 5 dashboard cards read "No date set" and "No providers
booked yet", and the page is 1,956 pixels tall. The design shows every date and provider status in
900 pixels.

**What it cannot say.** How My work behaves with live data, because it is a design with sample data.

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
