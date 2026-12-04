# C-18: Only a review's author can change or delete it

Back to the [organizer loops board](board.md).

Any signed-in user could edit or delete another user's review.

## Outcomes

- [x] 💻 code ran: a stranger's edit and delete are refused and the review is unchanged · 403 for both on a database copy `verified`
- [x] ✅ check passed: the author and an admin can still change and delete, the reviewed person cannot, and a review cannot be moved to another booking · 13 new tests; 262 tests, OK `verified`

[What the server answered, before and after](../../artifacts/results/can-a-stranger-change-a-review/README.md).
