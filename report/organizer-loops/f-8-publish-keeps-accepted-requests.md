# F-8: publish keeps accepted requests

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: an accepted request with no live hold can be held and published again into a booking · commit `4ffe455`. Django ran 73 tests on commit `ae9e672` with only the 2 F-3 tests red `verified`
- [ ] ✅ check passed: the 'hold refused' path works for 200 guests, which waits on the capacity work in P-1
- [ ] ✅ check passed: the 'approved, no hold' and 'approved, hold refused' rows in the transition table read works after a rerun
