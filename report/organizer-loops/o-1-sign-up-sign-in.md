# O-1: a new organizer can sign up and sign in

Back to the [organizer loops board](board.md).

The [sign-up before and after](../../artifacts/results/can-a-new-organizer-sign-up/sign-up-before-and-after.png) and the [record of one new organizer through four requests](../../artifacts/results/can-a-new-organizer-sign-up/one-organizer-four-requests.png) show this row's work. The [sign-up evidence card](../../artifacts/results/can-a-new-organizer-sign-up/README.md) says how each was made.

## Outcomes

- [x] 🖱️ UI screenshots: sign-up, onboarding and sign-in on the new design ([sign-up](../../artifacts/results/can-a-new-organizer-sign-up/sign-up-screen.png), [onboarding](../../artifacts/results/can-a-new-organizer-sign-up/onboarding-screen.png), [onboarding finished](../../artifacts/results/can-a-new-organizer-sign-up/onboarding-done-screen.png), [login](../../artifacts/results/can-a-new-organizer-sign-up/log-in-screen.png))
- [x] ✅ check passed: a browser test creates a fresh organizer and signs back in (`frontend/tests/e2e/organizer-signup.spec.ts`, 3 of 3 runs at commit `970f84d`)
- [x] ✅ check passed: a sign-up asking for the role `ADMIN` is refused, which [F-28](f-28-sign-up-cannot-grant-admin.md) proves (the same test file: 400, and no account to log in to)
