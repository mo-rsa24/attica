# F-13: chat and pages read roles

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: chat room pairing, the organizer-only button and the provider label all follow `roles` · commit `7fdd242`, `chat/test_role_sides.py` and `provider-role-label.spec.ts`. Django passes 167 of 167 and the browser suite has 37 passed and 1 skipped at `c671ccf`. An account with no role still falls back on `user_type`, and the backlog holds the 19 provider accounts this misses `verified`
