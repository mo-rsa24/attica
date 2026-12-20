# Brief for Claude Design: event creation, a calendar shell, and the wide-screen location, artist and provider screens

Written for: you, to paste into Claude Design with the pictures listed under "What to attach".

For Claude Design, on a canvas called "Attica Event Creation, wide screen".

## Background

Attica is an event marketplace. An organizer plans one event on a calendar: they click an hour,
name the event, ask a venue, an artist and a service provider for that time, pay a 30 minute held
deposit, publish, and then sell tickets. The app is built with a white and pink/coral Side Rail
look, chosen on 2026-12-04 and already merged. The create-event workspace, the provider picker and
the three role dashboards are built to earlier canvases ("Attica Calendar Create Flow", the
availability page on "Attica Availability, wide screen"). A code check on 2026-12-19 found the
built screens leave several gaps, listed below, and the owner wants the screens redesigned to use
more of the width on a desktop.

The owner has since chosen two sources of ideas. Google Calendar's day view gives the shell and the
two-step create flow. Uber's published ride-request diagrams give the way a request is followed
from "sent" to "answered", with a next step when the answer is no. Both are inspiration for
layout and behaviour. Neither one's logo, icons, colours or wording appears on the canvas.

## Objectives

1. Redesign the create-event workspace for a 1440 pixel desktop so the calendar, the event panel
   and the provider list are all in view at once, with the calendar taking the most room.
2. Give the whole app one calendar shell (group 1 below): a top bar with a toggleable hamburger
   menu, and a left panel holding a Create button and a mini month calendar.
3. Split event creation into two steps (group 1 and group 2 below): a small quick-create popover
   for the few details every event needs, and a full-screen view, opened from "More options", for
   the venue, the artists and the service providers.
4. Design the published state of an event so an organizer can still change its time, venue and
   providers, or is told plainly where to do it. Today the panel only says "Your event is live. Its
   details are locked here."
5. Redesign the location screen (choosing a venue) as a wide two-column view: the list and search
   on the left, the chosen venue's profile, calendar strip and photos on the right.
6. Redesign the artist screen and the provider (service) screen the same way, so all three kinds
   of provider share one layout.
7. Design how a booking request is followed after it is sent (group 3 below): its stage, the time
   left on it, what happens when the answer is no or the time runs out, and the notification that
   tells each side.
8. Redesign the organizer's event card on the dashboard so it shows the event's date, the
   providers booked and the counts that matter, with a designed empty, expired and failed state.
9. Show each screen at 1440, 1000 and 390 pixels wide, each with its empty, loading, error and full state.
10. Mark on the canvas which parts are new and which keep the built behaviour.

## What to attach

| File | What it shows |
|---|---|
| `artifacts/notes/the-design-system/create-event-workspace.jpg` | the approved workspace design |
| `artifacts/notes/the-design-system/built-workspace-review.png` | the real built workspace at 1440 and 390 pixels |
| `artifacts/notes/the-design-system/calendar-flow-on-the-real-canvas.jpg` | the calendar flow as drawn on the canvas |
| `artifacts/results/how-the-main-flows-work-as-blueprints/8-screens-beside-the-system-create-from-the-calendar.png` | the clicked hour, the review and the published panel beside what each does on the server |
| `artifacts/results/how-the-main-flows-work-as-blueprints/11-what-is-still-wrong-around-event-creation.png` | the 18 problems, marked on the flow |
| `artifacts/notes/the-design-system/provider-view-design/provider-view.png` | the provider view (banner, face, gallery) already drawn |
| `artifacts/notes/the-design-system/shell-references/google-calendar-day-view.png` | the shell to take ideas from: top bar, hamburger, Today, arrows, date title, view switcher, left panel, hour grid |
| `artifacts/notes/the-design-system/shell-references/google-calendar-mini-month.png` | the mini month calendar and the Create button area |
| `artifacts/notes/the-design-system/shell-references/google-calendar-quick-create.png` | the small popover opened by clicking an hour |
| `artifacts/notes/the-design-system/shell-references/google-calendar-more-options-full-screen.png` | the full-screen view opened by "More options": details on the left, guests on the right |
| `artifacts/notes/the-design-system/shell-references/uber-ride-request-flow.png` | a request followed from the rider's app to the driver's answer |
| `artifacts/notes/the-design-system/shell-references/uber-matching-algorithm-flow.png` | send to the top candidate, await the answer, accept, or decline or time out and try the next one |
| `artifacts/notes/the-design-system/shell-references/uber-notification-architecture.png` | one event sent out by several channels, each ending in delivered or failed, with a retry |

## What is already known

- Colours and logo stay: white and pink/coral with the temple logo, Side Rail navigation, full width on desktop (owner, 2026-12-04, `artifacts/notes/progress/decisions.md`).
- The picker's shape is settled: a calendar strip with a widen toggle, three tabs, search by name or @handle, filters, and a profile panel (owner, 2026-12-16).
- A venue can be asked only if it has a registered Attica account, so there is a person to talk to. Choosing a venue, artist or service works like searching for a profile on Instagram (owner, 2026-12-16).
- Show a rating only when real reviews exist. Leave out a verified tick, artist set length and "Invite them": the data has none of them (decisions, 2026-12-16).
- An artist's email and phone stay hidden from other people.
- A live event is locked in the workspace today (`frontend/src/components/workspace/EventPanel.jsx:652`). The server will accept a republish, so editing is possible; the design decides what the organizer sees.
- The dashboard card shows "No date set" on every event today because it reads a field the API does not send (`EventOrganizerDashboard.jsx:81`). The real date is `scheduled_date`. Total Bookings must leave out expired requests.
- A request has seven statuses: draft, pending, approved, declined, counter_proposed, withdrawn and expired. A pending request expires after its deadline. The organizer can withdraw a pending one. What follows a counter proposal is not settled; draw it as a dashed step labelled "open".
- A deposit hold lasts 30 minutes. A card ending 0002 is declined, 9995 is "insufficient funds", anything else is accepted. A declined try keeps the request and the hold, and the sheet says so. A lapsed hold shows a "Hold this time again" state that has never been captured on screen.
- Owner answers, 2026-12-20: accepting a counter-offer asks the organizer whether to move the event time or keep it. A published event can still change its time, venue, providers, description and photos, behind a banner and an "Update live event" button. Deleting a draft cancels its open requests and tells each provider. A provider already booked for a time is greyed in the picker and refused when a request is sent. Venues with no registered account show greyed with "Not on Attica yet". The dashboard card shows the date and time, the providers booked, the requests waiting for an answer, and the tickets sold as a count only.
- Payments are mock only. Do not draw a real payment form or any live payment copy.
- Tickets have no seats-left count and no payment step in the code today. Do not draw "5 seats left" or a price breakdown.
- The built workspace publishes in 6 clicks when the organizer picks a listed venue. The redesign must not add clicks to that path.
- Screens are tested at 1440, 1000 and 390 pixels wide, with text contrast at WCAG AA and controls of at least 24 pixels.

## What to take from Google Calendar, and what to leave

| Take | Where it goes in Attica |
|---|---|
| A top bar with a hamburger that opens and closes the left panel | The hamburger shows and hides the Side Rail menu (the role's navigation links). Closed, only the icons or nothing remain, so the calendar takes the whole width. |
| Today, previous and next arrows, the date as a title, the week number | The same controls above the organizer's calendar. |
| A Day, Week and Month switcher | Same three views of the organizer's calendar. |
| A search box in the bar | Searches the organizer's events and providers by name. |
| A Create button and a mini month in the left panel | Create opens the quick popover for the next free hour. The mini month jumps the main calendar to a date and marks days that hold an event. |
| A list of calendars with tick boxes | Layers on the main calendar: my events, held times, requests waiting for an answer. Any other layer is marked "not in the data". |
| Click an hour and a small popover opens | The quick-create popover: title, date, start and end time, and the venue search box. Nothing else. |
| "More options" opens a full-screen view with details on the left and guests on the right | The full-screen view: details on the left; the venue, artists and service providers on the right, each as the wide screen from objectives 5 and 6. A "Find a time" tab shows the picker's calendar strip. |
| Leave | Google's logo, the word "Calendar", "Upgrade", Meet, Tasks, appointment schedules, the time zone clock and any Google colour. |

## What to take from Uber, and what to leave

| Take | Where it goes in Attica |
|---|---|
| A request is followed through named stages (enters the system, sent to the top candidate, await response, accept) | A request tracker on each request: a row of stages with the current one marked and the time left. |
| Decline or time out leads to "try the next candidate or widen the search" | When a request is declined or expires, the tracker offers "Ask someone else" and opens the picker on the same date and the same kind of provider. It is a button the organizer presses. Attica does not pick for them. |
| Candidates are ranked | The picker keeps the sort control it has. Offer only sorts the data supports; any other is marked "not in the data". |
| Two apps see the same request from each side | The organizer's tracker and the provider's inbox show the same request with the same stage. The organizer sees "waiting", the provider sees "respond". |
| One event goes out by several channels, each ending in delivered or failed, with a retry | A notification list behind a bell in the top bar. It shows in-app and chat messages only. Other channels are marked "not in the data". A failed delivery shows a retry. |
| A scheduled ride is queued ahead and checked again before it is due | A hold that lapses in the next 10 minutes shows a countdown and the "Hold this time again" action. |
| Leave | Uber's logo, the car and map imagery, surge pricing, driver ETA and any price. Attica has none of them. |

## The four groups, in order

Show the owner each group as soon as it is drawn and wait for a yes before starting the next.

1. **Shell and quick create.** The top bar, the hamburger open and closed, the left panel with the mini month, the calendar, the quick-create popover, and the workspace with its published state.
2. **Full-screen "More options".** One view with a "Details" tab and a "Find a time" tab, the venue, artist and provider screens in one layout, and the Save and close controls.
3. **Request tracking and notifications.** The tracker, the "Ask someone else" step, the provider's matching inbox view, the hold countdown and the bell list.
4. **Dashboard card.** The event card with its date, the providers booked, the counts, and the empty, expired and failed states.

## Measurements to start from

These are asks. Change one if it breaks a rule above and say so on the canvas.

- Top bar 64 pixels high at 1440 and 56 at 390. It holds, left to right: the hamburger, the logo, Today, the two arrows, the date title, the view switcher, the search, the bell.
- Left panel 256 pixels wide at 1440. At 1000 it opens over the calendar with a dim layer. At 390 it is a drawer from the left edge. The hamburger toggles it at every width, and it remembers its last state.
- Quick-create popover 448 pixels wide at 1440, anchored beside the hour that was clicked, closed by Esc or a click outside. At 390 it is a bottom sheet.
- Full-screen view: the details column about 60 percent of the width, the providers column the rest, at 1440. Below 1000 pixels the providers column moves under the details.
- Click count: the route from clicking an hour to Publish stays at 6 clicks or fewer. List the clicks on the canvas, in order, beside the screens.

## When something is missing

If a field is not in "What is already known", draw it as an empty labelled slot marked "not in the data" and say so in the canvas notes. Do not invent a value. Ask the owner one question at the end, with the fallback you used, rather than stopping.

## Rules

- Work only on the new canvas. Do not edit "Attica Booking Screens", which anyone with the link can read, or any other existing canvas.
- Use the existing colours, type and logo. Do not introduce a new palette.
- Use no logo, icon set, colour or wording from Google or Uber.
- Nothing here is built. This brief produces designs only.

## What to hand back

One canvas with, per screen: the three widths, the four states, a note of what is new, and a short list of which built behaviour each screen keeps. A build spec for each group in the same shape as `artifacts/notes/the-design-system/workspace-design/build-spec.md`. The click count for the route from an hour to Publish. A table that lists, for each idea taken from Google Calendar or Uber, where it appears on the canvas and anything that was changed or dropped. The canvas link, pasted into the chat.

## What you will see

Along the way: after each of the four groups you show the canvas and ask for a yes. At the end, a closing report with: what was asked, the canvas link, which screens were drawn at which widths, what is still open, and at most one question.

## Owner approvals

- 2026-12-20: group 1 approved (calendar shell, quick create, workspace, published state). The click route from an empty hour to Publish is 6 clicks.
- 2026-12-20: group 2 approved (full-screen More options for venue, artist and provider), with a request to check the Details boards at three widths and Find a time at 1440 and 390.
- 2026-12-20: group 3 approved (request tracking and notifications). Email, SMS and push are marked not in the data. The route to Publish stays at 6 clicks.
- 2026-12-20: group 4 approved (dashboard event card). Total Bookings counts waiting plus approved and booked requests once each and leaves out declined, withdrawn and expired ones (the app's own rule).

How the four groups connect is drawn in [how the new screens connect](shell-references/how-the-new-screens-connect.png), with a card in [the shell references card](shell-references/README.md).
