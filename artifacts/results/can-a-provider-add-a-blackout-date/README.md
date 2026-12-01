# Can a provider add a blackout date?

Yes, since commit `5b66035`. Before it, the availability page posted `exception_type: 'BLACKOUT'`
and `AvailabilityException` accepts only `blackout`, so every blackout was refused. Row
[C-2](../../../report/organizer-loops/c-2-codex-blackout-fix.md) on the organizer loops board.

## blackout-added-201.png

Step 4, "Blackout dates", of `/provider-availability` after one period was added: the list shows
"2027-01-10 → 2027-01-12, C-2 check".

**How it was made.** On 2026-12-01 the main checkout at `5b66035` ran against a database copy at
`/tmp/attica-c2/db.sqlite3`, seeded with `seed_e2e`, under the app lock from the shared rules.
Playwright signed in as `e2e-artist`, created a marketplace profile in step 1, saved the default
booking policy in step 2, skipped step 3, and added the period in step 4.
`POST /api/scheduling/availability-exceptions/` returned 201 Created, and the copy then held one
row: id 1, resource 24, `blackout`, 2027-01-10 09:00 to 2027-01-12 18:00, reason "C-2 check".
`verified`
