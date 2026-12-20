# Job 4b: the organizer dashboard's event card (F-42 and F-44), frontend only

Work only in this folder, in `frontend/src/EventOrganizerDashboard.jsx` (claimed for you under holder
`interactive-codex-J-4b`). If you must edit any other existing file, stop on that edit and name it in your
report. Do not read anything outside this folder. Add no packages. Keep logic apart from styling: the card
will be restyled when its design is approved, so keep the markup small and in the style already on this page
(no new colours, no new libraries).

**What you can and cannot run.** Browser tests cannot run in your sandbox (no local ports). Run
`npm run lint` and `npm run build` from `frontend/` and report both. Write one Playwright spec (below) but
do not try to run it; Claude runs it.

## Owner's decision

The event card on the organizer dashboard shows exactly four things: the event's date and time, the
providers booked, the requests waiting for an answer, and the tickets sold as a count only (no seats left).

## Today

`EventSection` (top of the file) shows a date line `formatDate(event.date || event.data?.date)` and
`{bookings.length} providers`, where `bookings` are only the chat bookings. The page already loads four
lists in `fetchData`: `/api/events/my-events/`, `/api/chat/bookings/?role=organizer`,
`/api/scheduling/requests/?role=organizer` and `/api/scheduling/bookings/?role=organizer`. Known faults: a
draft's date is read from the wrong place so the card says "No date set"; the providers line counts chat
bookings and ignores the scheduling bookings, so an event with confirmed scheduling bookings reads as having
none; requests waiting and tickets sold are not on the card.

## Wanted

1. Date and time: show the start date AND start time on the card ("Sat 4 Jan 2031, 18:00"), read from
   wherever a published event and a draft each keep it (find out: a draft keeps it in its saved steps). When
   truly unset, say "Date not set".
2. Providers booked: the number, and the provider names, of confirmed SCHEDULING bookings for this event
   (the `/api/scheduling/bookings/?role=organizer` rows, grouped by event or draft), not the chat bookings
   count. Show up to three names, then "and N more". Zero reads "No providers booked yet".
3. Requests waiting: the number of scheduling requests for this event with status pending or
   counter_proposed (from `/api/scheduling/requests/?role=organizer`). Zero shows nothing for this item.
4. Tickets sold: a plain count (for example "42 tickets sold"), from a field the my-events data already
   carries if one exists (look for `reserved_ticket_count` and similar in
   `backend/main/events/serializer.py`, which you may read for field names only). If NO existing field gives
   tickets sold per event, do not invent one: leave this item out, and say so plainly in your report with the
   exact endpoint and field the backend would need to add.
5. Keep the existing expand/collapse, status groups and cancel behaviour working.

## Test to write (Claude runs it)

`frontend/tests/e2e/dashboard-event-card.spec.ts`, in the style of
`frontend/tests/e2e/dashboard-totals.spec.ts`: sign in as the seeded organizer, open the dashboard, and
check that an event card shows its date with a time, a provider count that matches the scheduling bookings
list, and a requests-waiting count that matches the scheduling requests list. Do not run it.

## What done looks like

`npm run lint` and `npm run build` pass; your report lists each file and line changed, why, the commands and
results, and anything you saw and left alone (especially tickets sold). Under 30 lines.
