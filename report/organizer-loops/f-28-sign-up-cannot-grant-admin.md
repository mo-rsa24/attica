# F-28: sign-up cannot grant admin

Back to the [organizer loops board](board.md).

Anyone can create an administrator account through the public sign-up. `RegisterSerializer` (`users/serializers.py:54`) creates whatever role name the request sends, and `is_admin` (`scheduling/permissions.py:19`) trusts a role named `ADMIN`.

A test on a throwaway in-memory database at commit `897a938` compared two new accounts:

| Request | Ordinary account, role `EVENT_ORGANIZER` | Account that sent role `ADMIN` |
|---|---|---|
| `POST /api/accounts/register/` | 201 | 201 |
| `GET /api/scheduling/ops/outbox-events/` | 403 | 200 |
| `GET /api/scheduling/ops/dead-letters/` | 403 | 200 |
| `PATCH` another provider's listing | 404, listing unchanged | 200, listing renamed |

The main database holds only the five public roles, so no account has used this there.

## Outcomes

- [x] ✅ check passed: `POST /api/accounts/register/` with role `ADMIN` returns 400 and creates no role row · commit `8211d99`, `test_admin_role_is_refused` `verified`
- [x] ✅ check passed: any role outside the five public names is refused · commit `8211d99`, `test_every_name_outside_the_five_public_roles_is_refused` `verified`
- [x] ✅ check passed: a sign-up with one or several of the five public roles still works · commit `8211d99`, `test_each_public_role_can_sign_up` and `test_several_public_roles_can_sign_up_together` `verified`
- [x] ✅ check passed: a read-only query of the main database lists no user holding a role outside the five · on 2026-11-23, all 30 role assignments on the main database use the five public names, and 0 fall outside them `verified`
