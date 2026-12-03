# Can a provider move a record onto another provider's profile?

Not since commit `f087fe8`. Before it, changing the profile on your own window or blackout moved it
onto someone else's. Row
[C-17](../../../report/organizer-loops/c-17-no-moving-records.md) on the organizer loops board.

## What the server answered

| Request, signed in as `e2e-service` | Before, `7ada6a7` | After, `f087fe8` |
|---|---|---|
| create a window on profile 19 (not theirs) | 403 | 403 |
| move their own window onto profile 19 | 200, moved | 403, stays on their profile |
| move their own blackout onto profile 19 | 200, moved | 403, stays on their profile |

**How it was made.** On 2026-12-03 the main checkout ran each time against a seeded database copy
under `/tmp`, under the app lock. A script signed in as `e2e-service`, created a vendor profile, a
window and a blackout on it, then sent a `PATCH` changing `resource` to 19, the profile of
`e2e-artist`, and read both records back. `verified`
