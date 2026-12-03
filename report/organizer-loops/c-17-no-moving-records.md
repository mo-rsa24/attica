# C-17: A provider cannot move a record onto another profile

Back to the [organizer loops board](board.md).

A signed-in provider could move their own weekly window or blackout onto another provider's
profile, which closed or opened the other provider's dates. The server checked who managed the
record before the change and not where it was going.

## Outcomes

- [x] 💻 code ran: the move is refused and the record stays · 403 for a window and a blackout on a database copy `verified`
- [x] ✅ check passed: booking rules and slots are covered too · tests move all four kinds to another owner and expect 403 with the record unchanged `verified`
- [x] ✅ check passed: ordinary edits, moves between your own profiles and admin moves still work · 114 scheduling tests, OK `verified`

[What the server answered, before and after](../../artifacts/results/can-a-record-be-moved-to-another-profile/README.md).

## Found beside it, not fixed

These are in the [bug backlog](../../artifacts/notes/progress/backlog.md) and outside the
availability page.

- Any signed-in user can edit another user's review. `verified`
- A profile can be linked to a venue, artist or vendor record its owner does not own, and a slot to another profile's window. `read in code`
