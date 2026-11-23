# F-30: every account has a profile row

Back to the [organizer loops board](board.md).

The main database holds 82 accounts, and 50 of them have no `UserProfile` row, so `GET /api/accounts/profile/` returns 404 for those people. The signal meant to create the row listened for Django's `User`, and this app saves `CustomUser`.

Row O-1 fixes this for new accounts on `loop/organizer`, by creating the row in `RegisterAPIView` after the save signals. The 50 existing accounts need a one-time write to the main database, which waits for the owner's yes.

Pointing the `users/models.py` signal at `CustomUser` is unsafe. `create_vendor_profile` (`vendors/models.py:194`) skips any account that already has a `profile`, so that change stops new accounts getting a vendor profile.

## Outcomes

- [ ] ✅ check passed: a read-only count of the main database shows 0 accounts with no profile row, after the owner has said yes to that write
- [ ] ✅ check passed: `GET /api/accounts/profile/` returns 200 for an account that had no row
