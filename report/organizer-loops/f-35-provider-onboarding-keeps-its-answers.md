# F-35: provider onboarding keeps its answers

Back to the [organizer loops board](board.md).

Artists, service providers and venue managers are asked for a bio, and artists for genres, but `handleNext` in `frontend/src/OnboardingPage.jsx` only saves the Basics step, so those answers are discarded. The Availability, Pricing and Capacity steps have no screen, so each shows an empty card with a Next button.

## Outcomes

- [ ] ✅ check passed: an artist, service provider and venue manager each finish onboarding and their bio is saved
- [ ] ✅ check passed: no onboarding step renders empty
