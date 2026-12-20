# Job 4b, second try: the event card on the My work page (frontend only)

Work only in this folder, in `frontend/src/MyWorkPage.jsx` and `frontend/src/my-work.css` (both claimed for
you under holder `interactive-codex-J-4b2`). If you must edit any other existing file, stop on that edit and
name it. Do not read anything outside this folder. Add no packages. Keep logic apart from styling: the card
will be restyled when its design is approved, so keep new markup small, in the existing `mw-` class style on
this page, with no new colours.

**What you can and cannot run.** Browser tests cannot run in your sandbox (no local ports). Run
`npm run lint` and `npm run build` from `frontend/` and report both (lint already has 33 errors before your
change; report only whether your files add any). Write one Playwright spec (below) but do not run it; Claude
runs it.

## Why a second try

The first try edited `EventOrganizerDashboard.jsx`, which no route shows to an organizer any more:
`/dashboard/organizer` redirects an organizer to `/my-events`, which renders `MyWorkPage` for the organizer
role. The page an organizer actually sees is `MyWorkPage.jsx`. Do not touch `EventOrganizerDashboard.jsx`.

## Owner's decision

Each event on the organizer's page shows exactly four things: the event's date and time, the providers
booked, the requests waiting for an answer, and the tickets sold as a count only (no seats left).

## Today (read the code to confirm)

Each event row in `MyWorkPage.jsx` already shows its date and time (`startOf`/`endOf`), the guest count, the
tickets reserved (`reserved_ticket_count`, worded "N tickets reserved"), and three small marks V, A and S for
venue, artist and services whose colour shows request status. The page already loads the organizer's
scheduling requests, scheduling bookings and chat bookings and matches them to events (`matchWork`). What
the row does not say in plain words is WHICH providers are booked and HOW MANY requests are waiting.

## Wanted

1. Date and time: already shown. Confirm it, change nothing, and say so in your report.
2. Providers booked: add to each event row one plain line "N provider(s) booked: Name, Name" using the
   confirmed scheduling bookings matched to that event, up to three names then "and N more". When none,
   "No providers booked yet". Use the data `matchWork` already matches; do not add a request.
3. Requests waiting: add "N request(s) waiting" for the scheduling requests matched to that event with
   status pending or counter_proposed. Show nothing for this item when the count is zero.
4. Tickets sold: the row already says "N tickets reserved". Change the wording to "N tickets sold" and keep
   the count only. Do not add seats left.
5. The page's tabs, the needs-you logic and the selected-event panel keep working.

## Test to write (Claude runs it)

`frontend/tests/e2e/my-work-event-card.spec.ts`, in the style of `frontend/tests/e2e/my-work.spec.ts`: as the
seeded organizer, open /my-events and check a row shows a "providers booked" line whose count matches the
confirmed bookings and a "request waiting" line matching the waiting requests (create them through the API
the way `my-work.spec.ts` or `dashboard-totals.spec.ts` set up data). Do not run it.

## What done looks like

`npm run lint` and `npm run build` pass for your files; your report lists each file and line changed, why,
the commands and results, and anything you saw and left alone. Under 30 lines.
