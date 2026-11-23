# F-23: Published events stay published

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: PATCH is_draft true on a published event no longer leaves status published with is_draft true (is_draft is writable at backend/main/events/serializer.py:69); the row 'published → published with is_draft true' in artifacts/results/how-the-whole-event-moves/transitions.md reads works after a rerun · commit `a8e4f4c`. The row works at `f36c531` in `artifacts/results/how-the-whole-event-moves/what-each-branch-changes.md` `verified`
