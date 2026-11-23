# F-21: Request links open the request

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: an accepted-request notification (backend/main/notifications/serializers.py:37 sends /booking-request/:id) and the Booking Summary links (frontend/src/components/booking/EventBookingSummaryDrawer.jsx:79, :105) open that request; today no route matches, so frontend/src/App.jsx:150 redirects to the home page · commit `9638d29`, `request-links.spec.ts`. Django passes 167 of 167 and the browser suite has 37 passed and 1 skipped at `c671ccf` `verified`
