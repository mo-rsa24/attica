# F-9: buyers cannot edit ticket truth

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: a buyer cannot set payment status or move a ticket, and draft events and the buyer limit are refused · commit `ae9e672`. Django ran 73 tests on commit `ae9e672` with only the 2 F-3 tests red `verified`
- [x] ✅ check passed: the seven broken ticket rows in the transition table read works after a rerun · all seven read works at `f36c531` in `artifacts/results/how-the-whole-event-moves/what-each-branch-changes.md` `verified`
