# F-27: Deleting a published draft keeps requests

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: deleting a published draft leaves every accepted request that F-8 kept linked to it, which commit 4ffe455 made the delete remove · commit `c671ccf`. The delete returns 409 and the request stays approved and linked, in `events/test_delete_published_draft.py` and `delete-published-draft.spec.ts`, which failed before the fix `verified`
- [x] ✅ check passed: a request with a live hold on that draft keeps a true slot count after the delete · commit `c671ccf`. The slot stays at 1 reserved and the hold stays active, in `events/test_delete_published_draft.py`, which failed before the fix `verified`
