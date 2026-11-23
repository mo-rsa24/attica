# F-11: deleting an event keeps its bookings and tickets

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: deleting a published event with a confirmed booking or a ticket is refused or handled without silently removing those rows · commit `37fb640`. The delete returns 409 and both rows stay at `f36c531` in `artifacts/results/how-the-whole-event-moves/what-each-branch-changes.md` `verified`
