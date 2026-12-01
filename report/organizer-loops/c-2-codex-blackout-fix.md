# C-2: Codex's blackout fix merged and proven in a browser

Back to the [organizer loops board](board.md).

A provider cannot add a blackout date: the availability page posts `exception_type: 'BLACKOUT'`
and `AvailabilityException` accepts only `blackout`. Codex fixed it in commit `525a699` on
`codex/blackout-value`, and it is on the working branch as `5b66035`.

## Outcomes

- [x] ✅ check passed: commit `525a699` is on the working branch · cherry-picked as `5b66035` on `fix-maintenance-worker-import`, file claimed as `interactive-codex-C-2` while it landed `verified`
- [x] 💻 code ran: signed in as a provider, the availability page's step 4 adds a blackout period, and `POST /api/scheduling/availability-exceptions/` returns 201 · as `e2e-artist` on a seeded database copy: 201 Created, and the copy holds the row `blackout`, 2027-01-10 to 2027-01-12, in [the blackout evidence](../../artifacts/results/can-a-provider-add-a-blackout-date/README.md) `verified`

<a href="../../artifacts/results/can-a-provider-add-a-blackout-date/blackout-added-201.png"><img src="../../artifacts/results/can-a-provider-add-a-blackout-date/blackout-added-201.png" width="200" alt="Step 4 of the availability page listing the added blackout period"></a>
