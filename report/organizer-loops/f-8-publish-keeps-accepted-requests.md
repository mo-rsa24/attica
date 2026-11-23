# F-8: publish keeps accepted requests

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: an accepted request with no live hold can be held and published again into a booking · commit `4ffe455`. Django ran 73 tests on commit `ae9e672` with only the 2 F-3 tests red `verified`
- [x] ✅ check passed: the 'hold refused' path works for 200 guests. A 200-guest event holds a slot of capacity 1 and a second organizer is refused with a 409, in `scheduling/test_capacity_counts_bookings.py` on commit `40b6ec2`
- [x] ✅ check passed: the 'approved, no hold' and 'approved, hold refused' rows in the transition table read works after a rerun · `artifacts/results/how-the-whole-event-moves/what-each-branch-changes.md`: 'approved, no hold' works at `f36c531`, and 'approved, hold refused' works at `0572660` on `loop/organizer` after P-1 `verified`
