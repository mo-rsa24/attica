# F-5: provider dashboards survive a refresh

Back to the [organizer loops board](board.md).

## Outcomes

- [x] 💻 code ran: the dashboard waits for the user, and a bad owner id returns 400 · commit `9af2ba9`. Django ran 73 tests on commit `ae9e672` with only the 2 F-3 tests red `verified`
- [x] ✅ check passed: `provider-refresh.spec.ts` reloads each provider dashboard with no failed request, 3 runs each, as Loop 1 printed it `stated`
- [x] ✅ check passed: the same spec compares a real provider's request and booking counts after a reload, as Loop 1 printed it `stated`
