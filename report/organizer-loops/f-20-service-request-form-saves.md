# F-20: Service request form saves

Back to the [organizer loops board](board.md).

## Outcomes

- [ ] ✅ check passed: the form at /services/:id/request, reached from frontend/src/ListingPage.jsx:243, no longer posts to /api/vendors/booking-requests/ at frontend/src/RequestToBook.jsx:19, which returns 404 and shows the organizer nothing; it books through scheduling, or the organizer is told why it cannot
