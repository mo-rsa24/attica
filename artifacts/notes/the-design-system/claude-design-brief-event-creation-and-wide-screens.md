# Brief for Claude Design: event creation and the wide-screen calendar, location, artist and provider screens

Written for: you, to paste into Claude Design with the pictures listed under "What to attach".

For Claude Design, on a new canvas called "Attica Event Creation, wide screen".

## Background

Attica is an event marketplace. An organizer plans one event on a calendar: they click an hour,
name the event, ask a venue, an artist and a service provider for that time, pay a 30 minute held
deposit, publish, and then sell tickets. The app is built with a white and pink/coral Side Rail
look, chosen on 2026-12-04 and already merged. The create-event workspace, the provider picker and
the three role dashboards are built to earlier canvases ("Attica Calendar Create Flow", the
availability page on "Attica Availability, wide screen"). A code check on 2026-12-19 found the
built screens leave several gaps, listed below, and the owner wants the screens redesigned to use
more of the width on a desktop.

## Objectives

1. Redesign the create-event workspace for a 1440 pixel desktop so the calendar, the event panel
   and the provider list are all in view at once, with the calendar taking the most room.
2. Design the published state of an event so an organizer can still change its time, venue and
   providers, or is told plainly where to do it. Today the panel only says "Your event is live. Its
   details are locked here."
3. Redesign the location screen (choosing a venue) as a wide two-column view: the list and search
   on the left, the chosen venue's profile, calendar strip and photos on the right.
4. Redesign the artist screen and the provider (service) screen the same way, so all three kinds
   of provider share one layout.
5. Redesign the organizer's event card on the dashboard so it shows the event's date, the
   providers booked and the counts that matter, with a designed empty, expired and failed state.
6. Show each screen at 1440, 1000 and 390 pixels wide, each with its empty, loading, error and full state.
7. Mark on the canvas which parts are new and which keep the built behaviour.

## What to attach

| File | What it shows |
|---|---|
| `artifacts/notes/the-design-system/create-event-workspace.jpg` | the approved workspace design |
| `artifacts/notes/the-design-system/built-workspace-review.png` | the real built workspace at 1440 and 390 pixels |
| `artifacts/notes/the-design-system/calendar-flow-on-the-real-canvas.jpg` | the calendar flow as drawn on the canvas |
| `artifacts/results/how-the-main-flows-work-as-blueprints/8-screens-beside-the-system-create-from-the-calendar.png` | the clicked hour, the review and the published panel beside what each does on the server |
| `artifacts/results/how-the-main-flows-work-as-blueprints/11-what-is-still-wrong-around-event-creation.png` | the 18 problems, marked on the flow |
| `artifacts/notes/the-design-system/provider-view-design/provider-view.png` | the provider view (banner, face, gallery) already drawn |

## What is already known

- Colours and logo stay: white and pink/coral with the temple logo, Side Rail navigation, full width on desktop (owner, 2026-12-04, `artifacts/notes/progress/decisions.md`).
- The picker's shape is settled: a calendar strip with a widen toggle, three tabs, search by name or @handle, filters, and a profile panel (owner, 2026-12-16).
- A venue can be asked only if it has a registered Attica account, so there is a person to talk to. Choosing a venue, artist or service works like searching for a profile on Instagram (owner, 2026-12-16).
- Show a rating only when real reviews exist. Leave out a verified tick, artist set length and "Invite them": the data has none of them (decisions, 2026-12-16).
- An artist's email and phone stay hidden from other people.
- A live event is locked in the workspace today (`frontend/src/components/workspace/EventPanel.jsx:652`). The server will accept a republish, so editing is possible; the design decides what the organizer sees.
- The dashboard card shows "No date set" on every event today because it reads a field the API does not send (`EventOrganizerDashboard.jsx:81`). The real date is `scheduled_date`. Total Bookings must leave out expired requests.
- A deposit hold lasts 30 minutes. A card ending 0002 is declined, 9995 is "insufficient funds", anything else is accepted. A declined try keeps the request and the hold, and the sheet says so. A lapsed hold shows a "Hold this time again" state that has never been captured on screen.
- Payments are mock only. Do not draw a real payment form or any live payment copy.
- Tickets have no seats-left count and no payment step in the code today. Do not draw "5 seats left" or a price breakdown.
- The built workspace publishes in 6 clicks when the organizer picks a listed venue. The redesign must not add clicks to that path.
- Screens are tested at 1440, 1000 and 390 pixels wide, with text contrast at WCAG AA and controls of at least 24 pixels.

## When something is missing

If a field is not in "What is already known", draw it as an empty labelled slot marked "not in the data" and say so in the canvas notes. Do not invent a value. Ask the owner one question at the end, with the fallback you used, rather than stopping.

## Rules

- Work only on the new canvas. Do not edit "Attica Booking Screens", which anyone with the link can read, or any other existing canvas.
- Use the existing colours, type and logo. Do not introduce a new palette.
- Show the owner each of the three groups (workspace and published state, provider screens, dashboard card) as soon as it is drawn, and wait for a yes before starting the next.
- Nothing here is built. This brief produces designs only.

## What to hand back

One canvas with, per screen: the three widths, the four states, a note of what is new, and a short list of which built behaviour each screen keeps. A build spec for each group in the same shape as `artifacts/notes/the-design-system/workspace-design/build-spec.md`. The canvas link, pasted into the chat.

## What you will see

Along the way: after each group you show the canvas and ask for a yes. At the end, a closing report with: what was asked, the canvas link, which screens were drawn at which widths, what is still open, and at most one question.
