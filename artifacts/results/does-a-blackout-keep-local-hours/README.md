# Does a blackout keep the provider's local hours?

Yes, since commit `f74256e`. Before it, the page sent the typed times with no offset, so the API read
them as UTC, and the list showed the UTC date. Row
[C-7](../../../report/organizer-loops/c-7-blackout-local-hours.md).

Both pictures were made on 2026-12-03: the main checkout at `f74256e` ran against a database copy at
`/tmp/attica-c7/db.sqlite3`, seeded with `seed_e2e`, under the app lock. Playwright signed in as
`e2e-artist` and added a blackout from 2027-01-10 00:30 to 2027-01-10 17:00.
`POST /api/scheduling/availability-exceptions/` returned 201, and the copy held 2027-01-09 22:30 to
2027-01-10 15:00 UTC. `verified`

## blackout-in-johannesburg-hours.png

Step 4 at 1440 pixels wide: the list shows the typed date and times.

## blackout-on-a-phone.png

The same step at 390 pixels wide, full page. The period wraps onto two lines. The bottom bar sits
over the buttons only because the whole page was captured at once.
