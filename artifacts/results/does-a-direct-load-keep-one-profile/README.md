# Does a direct load of the availability page keep one profile?

Yes, since commit `b93ef17`. Before it, the page loaded before the signed-in user was known, showed
an empty profile step, and saving made a second profile. Row
[C-6](../../../report/organizer-loops/c-6-direct-load-keeps-one-profile.md).

## direct-load-shows-profile.png

`/provider-availability` typed straight into the browser by `e2e-artist`: step 1 holds the seeded
profile "E2E Artist" and offers "Save & continue".

**How it was made.** On 2026-12-03 the main checkout at `b93ef17` ran against a fresh database copy
at `/tmp/attica-c6/db.sqlite3`, seeded with `seed_e2e`, under the app lock. Playwright signed in,
loaded the page by its address and pressed the button. It sent
`PATCH /api/scheduling/resources/19/` (200), and the artist still owned one profile. `verified`
