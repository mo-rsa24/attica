# F-3: the eight known create-event bugs are fixed

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: `python manage.py test` passes 46 of 46 The suite now has more tests: Django passes 167 of 167 and the browser suite has 37 passed and 1 skipped at `c671ccf` `verified`
- [x] ✅ check passed: one regression test per fixed bug fails before its fix and passes after · each bug's test fails on the code before its fix and passes at `a9c050b`. Bug 1: `role-logins`, 404 on `/api/events/my/`. Bug 2: the login helper test times out with the old key. Bugs 3, 4 and 5: 8 Django tests. Bug 6: the old test expected 403 while the API answered 404, so the test was the part corrected. Bugs 7 and 8: all 3 `wizard-screens` tests `verified`
- [x] 🖱️ UI screenshots: the organizer dashboard, the step 4 address and the review screen showing the right values · `runbook/images/booking/03-seven-scenarios.png`, `runbook/images/wizard/step4-picked-address-kept.png` and `runbook/images/wizard/review-shows-step1-basics.png` on `loop/bugs`, commit `77394b4` `verified`
