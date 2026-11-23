# P-1: an organizer books a venue, and its manager accepts

Back to the [organizer loops board](board.md).

## Outcomes

- [ ] 🖱️ UI screenshots: the organizer finds a free date and requests it, then the manager accepts from their own login
- [ ] ✅ check passed: the accepted request creates one confirmed booking tied to the event
- [ ] ✅ check passed: a request for 200 guests can hold its slot once capacity counts bookings, which also closes [F-8's open check](f-8-publish-keeps-accepted-requests.md)
- [ ] ✅ check passed: when an organizer accepts a provider's new time on a draft, publishing books that new time, proved by a test that fails before the change (`accept_counter` at `backend/main/scheduling/services.py:1153`)
