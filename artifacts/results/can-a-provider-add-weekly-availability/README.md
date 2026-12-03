# Can a provider add weekly availability?

Yes, since commits `028593b` and `1aecfa4`. Before them the page posted `frequency: 'WEEKLY'` with
no `effective_start_date`, which the API refuses, and sent no timezone. Rows
[C-4](../../../report/organizer-loops/c-4-codex-weekly-availability.md) and
[C-5](../../../report/organizer-loops/c-5-weekly-window-timezone.md) on the organizer loops board.

Both pictures were made on 2026-12-03: the main checkout ran against a database copy at
`/tmp/attica-c4/db.sqlite3`, seeded with `seed_e2e`, under the app lock from the shared rules, and
Playwright signed in as `e2e-artist`.

## window-added-201.png

Step 3, "Weekly availability", of `/provider-availability` at `028593b`, after adding Monday 09:00
to 17:00. `POST /api/scheduling/availability-rules/` returned 201 Created, and the copy held rule 17:
`weekly`, weekdays `[0]`, starting 2026-12-03, timezone `UTC`. Read through `_rule_slot_to_utc`, that
rule opens 11:00 to 19:00 in Johannesburg. `verified`

## tuesday-in-own-timezone.png

The same step at `1aecfa4`, after adding Tuesday 09:00 to 17:00. The request returned 201 Created,
and rule 18 is stored as `Africa/Johannesburg` and opens 09:00 to 17:00 in Johannesburg. The Monday
row above it is rule 17, which belongs to a second profile made during the first run. `verified`
