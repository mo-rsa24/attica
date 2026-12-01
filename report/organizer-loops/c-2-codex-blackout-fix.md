# C-2: Codex's blackout fix merged and proven in a browser

Back to the [organizer loops board](board.md).

A provider cannot add a blackout date: the availability page posts `exception_type: 'BLACKOUT'`
and `AvailabilityException` accepts only `blackout`. Codex fixed it in commit `525a699` on
`codex/blackout-value`. The fix was read against the code, not run.

## Outcomes

- [ ] ✅ check passed: commit `525a699` is on the working branch
- [ ] 💻 code ran: signed in as a provider, the availability page's step 4 adds a blackout period, and `POST /api/scheduling/availability-exceptions/` returns 201
