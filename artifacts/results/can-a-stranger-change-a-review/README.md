# Can a stranger change another user's review?

Not since commit `fe9ddec`. Row [C-18](../../../report/organizer-loops/c-18-review-ownership.md) on
the organizer loops board.

| Signed in as `e2e-service`, who did not write review 1 | Before, `2c216a6` | After, `fe9ddec` |
|---|---|---|
| change the rating from 5 to 1 | 200, saved | 403, stays 5 |
| delete the review | not run | 403, still there |

**How it was made.** The main checkout ran each time against a seeded database copy under `/tmp`,
under the app lock. A script signed in as `e2e-service` and sent `PATCH` and `DELETE` to
`/api/scheduling/reviews/1/`, a review written by user 72, then read the list again. The first run
was on 2026-12-03 and the second on 2026-12-04. `verified`
