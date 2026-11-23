# O-1 plan: a new organizer signs up, is onboarded and signs back in

Back to [row O-1](o-1-sign-up-sign-in.md).

This row is done when a browser test creates a fresh organizer, takes them through onboarding and signs them back in, and screenshots show all three screens on the new design. The work happens in `/home/molef/Work/attica-loop-organizer` on `loop/organizer`, and the app runs only on the database copy in `/tmp/attica-loop-organizer/`.

## What is broken today

| Step | What happens at commit `897a938` | Where |
|---|---|---|
| Sign-up finishes | The organizer lands on home, and nothing in the app links to onboarding | `frontend/src/Register.jsx:28` |
| Onboarding saves the name | `PUT /api/accounts/profile/` returns 404, because no profile row exists | `backend/main/users/models.py:90` listens for Django's `User`, and this app saves `CustomUser` |
| Onboarding asks for event types | The answers are never sent or stored, and no field exists for them | `frontend/src/OnboardingPage.jsx:218` |
| Sign-up fails | Every failure says "Registration failed", including a username already taken | `frontend/src/AuthProvider.jsx:137` |
| All three screens | They use hand-written styles and none of the new design components | `Register.jsx`, `Login.jsx`, `OnboardingPage.jsx` |

The public sign-up also accepts a role named `ADMIN`. Loop 1 fixes that in row [F-28](f-28-sign-up-cannot-grant-admin.md) on `loop/bugs`, and O-1 cannot be marked done until it lands. This branch leaves `backend/main/users/serializers.py` alone so the two loops never edit it twice.

## The pieces

1. **Write the failing browser test.** `frontend/tests/e2e/organizer-signup.spec.ts` walks sign-up, onboarding, log out and sign back in. It proves the row by passing and starts red at the first broken step above.
2. **Send a new account to onboarding.** Sign-up goes to `/onboarding`. The test gets past its first failure.
3. **Make onboarding save.** The name reaches the account and a new user gets a profile row, with a Django test for each. The test reaches the done screen.
4. **Show the real sign-up errors.** A taken username, a bad email and a missing role each say what to fix, beside the field they belong to.
5. **Rebuild the three screens on the design components.** `Button`, `Field` and `Card` replace the hand-written controls, and the test keeps passing.
6. **Prove it and ask for a yes.** Once the owner has merged F-28 from `loop/bugs` into `loop/organizer`, confirm a sign-up asking for `ADMIN` is refused on this branch. Run the browser test three times, run the Django suite against its known failures, take the three screenshots, and hold the row for the owner.

## Still open

The onboarding step that asks for event types stores nothing, so it is out of the organizer's flow. Its component stays in `OnboardingPage.jsx`, and bringing it back needs a new field and a migration.

Existing accounts with no profile row are row [F-30](f-30-every-account-has-a-profile-row.md), because fixing them writes to the main database.
