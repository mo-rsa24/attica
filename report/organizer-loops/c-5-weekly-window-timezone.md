# C-5: Weekly windows keep the provider's timezone

Back to the [organizer loops board](board.md).

A rule with no timezone is read as UTC by `_rule_slot_to_utc`, so a Johannesburg provider's 09:00
opened at 11:00. Codex fixed it in `1aecfa4`: the page sends the timezone on the provider's profile.
Before `028593b` this page could not save a window at all, so the only `UTC` window it made is the one on the test copy.

## Outcomes

- [x] 💻 code ran: a Johannesburg provider adds 09:00 to 17:00 and the slot for that rule is 09:00 to 17:00 Johannesburg time · rule 17, saved before the fix, opens 11:00 to 19:00; rule 18, saved after it, is `Africa/Johannesburg` and opens 09:00 to 17:00, in [the weekly availability evidence](../../artifacts/results/can-a-provider-add-weekly-availability/README.md) `verified`

<a href="../../artifacts/results/can-a-provider-add-weekly-availability/tuesday-in-own-timezone.png"><img src="../../artifacts/results/can-a-provider-add-weekly-availability/tuesday-in-own-timezone.png" width="200" alt="Step 3 of the availability page listing the Monday and Tuesday windows"></a>
