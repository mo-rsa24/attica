# F-5: provider dashboards survive a refresh

Back to the [organizer loops board](board.md).

## Outcomes

- [ ] 💻 code ran: the dashboard waits for the logged-in user before it loads, and the API answers a bad owner id with 400
- [ ] ✅ check passed: a browser test reloads the venue, artist and service provider dashboards with no failed request
- [ ] ✅ check passed: a provider who owns a listing sees its real requests and bookings after a reload
